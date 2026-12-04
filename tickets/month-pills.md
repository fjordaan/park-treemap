# Ticket: Show Seasonal interest months as grey pills in the tree popup

## Summary

The popup already shows Tags, Form and Condition as pills. Show the
Seasonal interest months as pills too, all in one neutral grey. A
multi-coloured version was tried in fc-treemap and looked too busy.

Implemented in fc-treemap in commit `12c09c0`. It reuses the existing
`.tag-pills` / `.tag-pill` CSS.

## Implementation (index.html, `buildPopup`, line ~2378)

Replace:

```js
      html += `<div class="prop"><b>Seasonal interest:</b> <span>${esc(monthVals.join(', '))}</span></div>`;
```

with:

```js
      const monthPill = m => `<span class="tag-pill" style="background:#eef0f2;color:#4a5560">${esc(m)}</span>`;
      html += `<div class="prop"><b>Seasonal interest:</b><div class="tag-pills">${monthVals.map(monthPill).join('')}</div></div>`;
```

## Testing

Open the popup of a tree with several months. Each month shows as a small
grey pill on the same line as the label.
