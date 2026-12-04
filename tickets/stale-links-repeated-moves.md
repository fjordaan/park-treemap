# Ticket: Resolve stale tree links after repeated moves

## Summary

A link to a tree (`?ref=…`) goes stale when the tree is repositioned,
because the Ref comes from its coordinates. `resolveStaleRef` repairs it
using the History tab's "Prev Ref" → "Ref" rows. `handleRepositionTree` also
rewrites older History rows' Ref forward to the new one, so a single lookup
is normally enough.

There's a bug in that forward rewrite: it compares Refs **as text only**.
Sheets often stores a Ref as a number (48098.2141), while the app sends
"48098.21410". The comparison misses those rows, so after a tree is moved
**twice**, older links resolve to the intermediate Ref, which no longer
exists.

Fixed in fc-treemap in commit `bd2bd53` ("Resolve stale tree links after
repeated moves"). Port both halves.

## Implementation

### 1. apps-script.gs: compare numerically too (line ~532, in `handleRepositionTree`)

```js
        const hRefs = historySheet.getRange(2, hRefCol, hLastRow - 1, 1).getValues();
        // Compare numerically as well as as text, like findTreeRow: a Ref may be
        // stored as a number (48098.2141) or as text ("48098.21410").
        const oldRef = parseFloat(data.ref);
        for (let i = 0; i < hRefs.length; i++) {
          if (String(hRefs[i][0]) === String(data.ref) || parseFloat(hRefs[i][0]) === oldRef) {
            historySheet.getRange(i + 2, hRefCol).setValue(newRef);
          }
        }
```

**Redeploy the Apps Script** afterwards (Deploy → Manage deployments → edit →
New version).

### 2. index.html: follow the chain of moves (`resolveStaleRef`, line 3092)

This also repairs links to trees already affected by the bug. Replace:

```js
      for (const row of rows.slice(1)) {
        if (parseFloat(row[prevRefCol]) === target) return row[refCol];
      }
```

with:

```js
      // Normally one lookup is enough (see above). But follow the chain of
      // moves anyway, in case an earlier row's 'Ref' wasn't forward-rewritten
      // (the rewrite used to compare Refs as text only, so it could miss a
      // Ref stored as a number, e.g. 48098.2141 vs "48098.21410").
      // `seen` stops a loop if a tree was moved back to an earlier position.
      const moves = rows.slice(1).map(r => [parseFloat(r[prevRefCol]), r[refCol]]);
      const seen = new Set([target]);
      let current = null, key = target;
      for (;;) {
        const hit = moves.find(([prev]) => prev === key);
        if (!hit) break;
        current = hit[1];
        key = parseFloat(current);
        if (isNaN(key) || seen.has(key)) break;
        seen.add(key);
      }
      if (current) return current;
```

## Testing

1. Copy a tree's link. Reposition the tree, then reposition it again.
2. Open the original link. It opens the tree at its latest position.
3. In the History tab, the earlier rows for that tree now show the latest
   Ref.
