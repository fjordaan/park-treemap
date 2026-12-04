# Ticket: Tree spread & height ("Show spread & height")

## Summary

Record and show each tree's **Spread** (canopy diameter, in metres) and
**Height** (metres):

- **"Show spread & height" checkbox** in the Other filters, off by default.
  It's added to shared links as `spread=1`, and Reset turns it off.
- **Canopy circles, for everyone:** while it's on, every tree with a Spread
  value gets a semi-transparent circle in its marker colour, sized to the
  spread. Circles sit under the markers, don't catch clicks, and hide when
  their marker is filtered out.
- **Popup, while it's on:**
  - a **Spread** row after Condition, e.g. "Spread: 12.5 m", for everyone
    when the tree has a value;
  - on enrolled devices the row is shown even with no value, plus a
    **"Set spread"** link;
  - a **Height** row (e.g. "Height: 8 m") after it, for everyone, when the
    tree has a height.
- **Set spread mode** (enrolled only):
  - Clicking "Set spread" closes the popup and shows the toast "Click on the
    edge of the tree canopy to set spread", with a live "· 10.0 m" reading
    and Cancel.
  - A circle in the marker colour follows the cursor out from the tree, up
    to a **15 m radius (30 m spread)**.
  - A click saves straight away, with no confirmation; the toast says
    "Spread set to 10.0 m". Esc or Cancel exits.
  - On touch: drag out to the canopy edge and lift to save. Map panning is
    off while setting spread.
- **Edit tree → More fields**, while the filter is on: **Spread (m)** and
  **Height (m)** side by side after Condition. Each takes a number of
  metres, rounded to 0.1, and anything else is rejected. With the filter
  off, the fields are hidden and a save leaves both sheet values alone.
- **Repositioning a tree moves its spread circle** with the marker.

Implemented in fc-treemap in commits `03a03d7`, `d9483e0` and `803a7af`. The
code below is adapted to park-treemap: no Future trees, park column names,
and park's `markers`-loop lookups.

**Sheet:** each park's trees tab needs a **"Spread"** column, and a
**"Height"** column if it doesn't have one. Header names must match exactly.
Values are plain numbers of metres, e.g. `12.5`.

---

## Implementation

### 1. apps-script.gs: `handleEditTree` (line ~478)

After `set('Condition', data.condition);`:

```js
  set('Spread',            data.spread);
  set('Height',            data.height);
```

`set` skips `undefined`, so an edit that doesn't send these leaves them
alone. "Set spread" saves through `editTree` too, sending only `ref`,
`spread` and `tree`. **Redeploy the Apps Script.**

### 2. index.html: CSS (next to `#map.add-mode`, line 133)

```css
    /* Set-spread mode: markers ignore the pointer so the click lands on the map. */
    #map.spread-mode .leaflet-marker-icon { pointer-events: none; }
    #map.spread-mode { cursor: crosshair; }
    body:not(.show-spread) .spread-field { display: none; }
    .tree-popup .set-spread-link { color: #2a7ae2; text-decoration: none; font-size: 12px; margin-left: 4px; }
    .tree-popup .set-spread-link:hover { text-decoration: underline; }
```

### 3. index.html: filter checkbox (Other group, line ~1437)

```html
        <label class="checkbox-item">
          <input type="checkbox" id="filter-show-spread" onchange="onShowSpreadChange()">
          Show spread &amp; height
        </label>
```

### 4. index.html: Edit tree fields (after the Condition label, line ~1614, inside the More fields block)

```html
        <div class="add-tree-year-row spread-field">
          <label>Spread (m)
            <span class="field-hint">Canopy diameter</span>
            <input name="spread" type="text" inputmode="decimal" placeholder="e.g. 12.5">
          </label>
          <label>Height (m)
            <span class="field-hint">To the top of the crown</span>
            <input name="height" type="text" inputmode="decimal" placeholder="e.g. 18">
          </label>
        </div>
```

The existing `.add-tree-year-row` (flex) and `.field-hint` styles lay them
out side by side with their hints.

### 5. index.html: keep the species colour map

The spread circle uses the marker colour, so make `loadData`'s `colourMap`
available outside it. At module level:

```js
  let treeColourMap = new Map(); // species → marker colour, set by loadData
```

and in `loadData`, after `const colourMap = buildColourMap(trees);` (line
~3173):

```js
    treeColourMap = colourMap;
```

### 6. index.html: popup rows (`buildPopup`, after `pillRow('Condition', …)`, line 2373)

`treeRef` is the escaped Ref that `buildPopup` already defines.

```js
    // Spread and Height rows (only while "Show spread & height" is on): the
    // values for everyone, plus "Set spread" on enrolled devices, even when
    // there's no spread yet.
    if (spreadOn()) {
      const sp = (tree['Spread'] || '').toString().trim();
      const canSet = canContribute() && tree['Ref'];
      if (sp || canSet) {
        html += `<div class="prop"><b>Spread:</b> ${sp ? `<span>${esc(sp)} m</span>` : ''}` +
          (canSet ? `<a href="#" class="set-spread-link" onclick="startSpreadMode('${treeRef}'); return false;">Set spread</a>` : '') +
          `</div>`;
      }
      const ht = (tree['Height'] || '').toString().trim();
      if (ht) html += row('Height', ht, /^\d+(\.\d+)?$/.test(ht) ? 'm' : '');
    }
```

### 7. index.html: the spread code

Put this after the map is created, e.g. just before `startReposition()` (line
3834):

```js
  // ── TREE SPREAD ───────────────────────────────────────────────────────────────
  const SPREAD_MAX_RADIUS_M = 15; // i.e. a 30 m maximum spread
  map.createPane('spreadPane');
  map.getPane('spreadPane').style.zIndex = 390; // under overlays (400) and markers (600)
  map.getPane('spreadPane').style.pointerEvents = 'none';
  const spreadLayer = L.layerGroup().addTo(map);
  let spreadTarget = null; // { tree, marker, circle, centre } while setting spread

  function spreadOn() {
    return !!document.getElementById('filter-show-spread')?.checked;
  }

  function markerFor(ref) {
    let hit = null;
    markers.forEach((m, t) => { if (!hit && t['Ref'] === ref) hit = { tree: t, marker: m }; });
    return hit;
  }

  function markerColour(tree) {
    if (tagKey(tree['Condition']) === 'dead') return '#888888';
    return treeColourMap.get(tree['Scientific name']) || '#888888';
  }

  function updateSpreadCircles() {
    spreadLayer.clearLayers();
    if (!spreadOn()) return;
    markers.forEach((marker, tree) => {
      const d = parseFloat(tree['Spread']);
      if (!(d > 0) || !map.hasLayer(marker)) return;
      const colour = markerColour(tree);
      L.circle(marker.getLatLng(), {
        radius: d / 2, pane: 'spreadPane', interactive: false,
        color: colour, weight: 1, opacity: 0.7, fillColor: colour, fillOpacity: 0.2
      }).addTo(spreadLayer);
    });
  }

  function onShowSpreadChange() {
    document.body.classList.toggle('show-spread', spreadOn());
    if (!spreadOn()) cancelSpreadMode();
    // Popups are built once per marker, so rebuild them for the new rows.
    markers.forEach((marker, tree) => marker.setPopupContent(buildPopup(tree)));
    updateSpreadCircles();
  }

  function startSpreadMode(ref) {
    if (!canContribute()) return;
    const hit = markerFor(ref);
    if (!hit) return;
    cancelSpreadMode();
    const { tree, marker } = hit;
    marker.closePopup();
    const colour = markerColour(tree);
    const centre = marker.getLatLng();
    const circle = L.circle(centre, {
      radius: 0.01, pane: 'spreadPane', interactive: false,
      color: colour, weight: 2, opacity: 0.9, fillColor: colour, fillOpacity: 0.3
    }).addTo(map);
    spreadTarget = { tree, marker, circle, centre };
    map.dragging.disable();
    document.getElementById('map').classList.add('spread-mode');
    const touch = window.matchMedia('(pointer: coarse)').matches;
    const toast = document.getElementById('add-toast');
    toast.innerHTML = `${touch ? 'Drag to' : 'Click on'} the edge of the tree canopy to set spread` +
      ` <span id="spread-readout"></span> &nbsp; <a href="#" id="spread-cancel" style="color:#fff;text-decoration:underline">Cancel</a>`;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    document.getElementById('spread-cancel').onclick = (ev) => { ev.preventDefault(); cancelSpreadMode(); };
  }

  // Radius (m) from the tree to a point, capped at the maximum.
  function spreadRadiusTo(latlng) {
    return Math.min(map.distance(spreadTarget.centre, latlng), SPREAD_MAX_RADIUS_M);
  }

  function previewSpread(latlng) {
    const r = spreadRadiusTo(latlng);
    spreadTarget.circle.setRadius(Math.max(r, 0.01));
    const el = document.getElementById('spread-readout');
    if (el) el.textContent = `· ${(Math.round(r * 2 * 10) / 10).toFixed(1)} m`;
  }

  function cancelSpreadMode() {
    if (!spreadTarget) return;
    map.removeLayer(spreadTarget.circle);
    spreadTarget = null;
    map.dragging.enable();
    document.getElementById('map').classList.remove('spread-mode');
    const toast = document.getElementById('add-toast');
    toast.classList.remove('show');
    toast.innerHTML = '';
  }

  async function finishSpreadMode(latlng) {
    if (!spreadTarget) return;
    const { tree, marker } = spreadTarget;
    const spread = String(Math.round(spreadRadiusTo(latlng) * 2 * 10) / 10);
    cancelSpreadMode();
    if (!(parseFloat(spread) > 0)) { showToast('Spread not set: click further from the tree.'); return; }
    const previous = tree['Spread'];
    tree['Spread'] = spread;
    updateSpreadCircles();
    showToast(`Saving spread: ${(+spread).toFixed(1)} m…`);
    try {
      await postToScript({ action: 'editTree', token: readContributorToken(), ref: tree['Ref'], spread, tree: treeLabel(tree) });
      marker.setPopupContent(buildPopup(tree));
      showToast(`Spread set to ${(+spread).toFixed(1)} m`);
    } catch (err) {
      tree['Spread'] = previous;
      updateSpreadCircles();
      showToast('Failed to save spread: ' + err.message);
    }
  }

  // Follow the cursor (or a dragging finger) while setting spread. A touch
  // sets it when the finger lifts; a mouse sets it on click (map click handler).
  (() => {
    const container = map.getContainer();
    let touchActive = false;
    container.addEventListener('pointerdown', (e) => {
      if (!spreadTarget || e.pointerType === 'mouse') return;
      touchActive = true;
      previewSpread(map.mouseEventToLatLng(e));
    });
    container.addEventListener('pointermove', (e) => {
      if (!spreadTarget) return;
      if (e.pointerType !== 'mouse' && !touchActive) return;
      previewSpread(map.mouseEventToLatLng(e));
    });
    container.addEventListener('pointerup', (e) => {
      if (!spreadTarget || e.pointerType === 'mouse' || !touchActive) return;
      touchActive = false;
      finishSpreadMode(map.mouseEventToLatLng(e));
    });
    container.addEventListener('pointercancel', () => { touchActive = false; });
  })();
```

If `toastTimer` is declared *after* this block, move this block below it, or
move the declaration up. It's a `let` at line ~3685.

### 8. index.html: hook it in

- **`applyFilters()`** (line 2665): call `updateSpreadCircles();` near the
  end, e.g. after `updateLabels()`.
- **Map click handler** (line 4697): first line
  `if (spreadTarget) { finishSpreadMode(e.latlng); return; }`.
- **Reposition branch of the same handler:** after
  `marker.setLatLng([...])` add `updateSpreadCircles();`. In the `.catch`,
  if the marker is moved back, call it again.
- **Esc handler** (line 4731): first check
  `if (spreadTarget) { cancelSpreadMode(); return; }`.
- **`buildFilterUrl()`** (line ~2732):
  `if (spreadOn()) params.set('spread', '1');`
- **`applyUrlFilters()`** (line ~2801):
  `if (params.get('spread') === '1') { document.getElementById('filter-show-spread').checked = true; onShowSpreadChange(); }`
- **`resetFilters()`** (line 2805):
  - add `#filter-show-spread` to the `querySelectorAll` list that unticks
    checkboxes;
  - then, before `applyFilters()`, call `cancelSpreadMode();` and
    `onShowSpreadChange();`.

### 9. index.html: Edit tree open & save

**`openEditTreeModal`**, next to the `year_died` line (~4323):

```js
    form.elements['spread'].value = tree['Spread'] || '';
    form.elements['height'].value = tree['Height'] || '';
```

**`submitEditTree`** (line 4425), after building `payload`. Only send these
while the fields are shown, so a save with the filter off never blanks them:

```js
    if (spreadOn()) {
      for (const [key, label, eg] of [['spread', 'Spread', '12.5'], ['height', 'Height', '18']]) {
        const raw = form.elements[key].value.trim();
        if (raw) {
          const v = parseFloat(raw);
          if (!/^\d+(\.\d+)?$/.test(raw) || !(v > 0)) {
            status.textContent = `${label} must be a number of metres, e.g. ${eg}`;
            btn.disabled = false;
            return;
          }
          payload[key] = String(Math.round(v * 10) / 10);
        } else {
          payload[key] = '';
        }
      }
    }
```

In the success branch, with the other in-memory updates:

```js
        if (payload.spread !== undefined) tree['Spread'] = payload.spread;
        if (payload.height !== undefined) tree['Height'] = payload.height;
```

After the popup is refreshed, call `updateSpreadCircles();`.

## Testing

1. Filter off: no circles, no Spread/Height rows, and no Spread/Height
   fields in Edit tree.
2. Filter on, enrolled: every popup has "Spread: Set spread".
3. Set spread on a tree:
   - the circle follows the cursor;
   - the readout matches twice the distance from the tree;
   - clicking saves;
   - the sheet's Spread cell updates;
   - the circle stays.
4. Move far from the tree. It caps at 30.0 m.
5. Esc and Cancel exit without saving.
6. On a phone, drag out and lift. It saves, and panning works again
   afterwards.
7. Edit tree: Spread and Height show side by side. "abc" is rejected and
   7.25 is saved as 7.3. With the filter off, saving leaves both cells
   untouched.
8. Not enrolled, filter on: circles show, and the popup shows Spread/Height
   values only where set, with no "Set spread".
9. Reposition a tree with a spread. The circle moves with it.
10. `?spread=1` opens with the filter on, and Reset turns it off.
