# Ticket: Always start the tree count with "Exclude dead" ticked

## Summary

The tree count is meant to leave out dead trees by default, and
`excludeFilters` does default to `deadCondition: true`. But the Refine tree
count settings are also saved in localStorage (`EXCLUDE_FILTERS_KEY`), and the
saved value overrides the default on every later visit. So once a browser has
saved `deadCondition: false`, "Exclude dead" stays unticked forever.

A user can untick it by hand. It is also unticked automatically, and saved,
when they filter on Condition: Dead (`conflictsWhen`). Either way it sticks.

Fixed in fc-treemap in commit `0a5c458` ("Always start the tree count with
Exclude dead ticked"). Port it.

## Implementation (index.html)

1. **Stop loading the saved value, and delete it** (around line 2606):

   ```js
   // Every page load starts from these defaults (Dead excluded). The choice
   // used to be saved in localStorage, which let an old "untick" (including
   // the automatic one when filtering on Condition: Dead) stick forever.
   const EXCLUDE_DEFAULTS = { deadCondition: true, shrubForm: false, bushForm: false, hedgeForm: false };
   const excludeFilters = { ...EXCLUDE_DEFAULTS };
   try { localStorage.removeItem(EXCLUDE_FILTERS_KEY); } catch (e) {}
   ```

2. **Stop saving it:**
   - In `applyFilters()` (around line 2668), remove the `excludeChanged`
     variable and the `localStorage.setItem(EXCLUDE_FILTERS_KEY, …)` line.
     Keep the code that unticks a conflicting option for the current visit.
   - In `buildTreeCountModal()` (around line 2853), remove the
     `localStorage.setItem(EXCLUDE_FILTERS_KEY, …)` line from the checkbox
     `onchange`.

3. **Reset restores the defaults.** In `resetFilters()` (line 2805), before
   `applyFilters()`:

   ```js
   Object.assign(excludeFilters, EXCLUDE_DEFAULTS);
   EXCLUDE_OPTIONS.forEach(opt => {
     const cb = document.getElementById(`exclude-opt-${opt.key}`);
     if (cb) cb.checked = excludeFilters[opt.key];
   });
   ```

4. Update any comment that still says the exclude state is "persisted",
   e.g. next to the `applyFilters()` call after `applyUrlFilters()` in
   `loadData`.

`EXCLUDE_FILTERS_KEY` is still needed, because it's what gets removed.

## Testing

1. In the console, run
   `localStorage.setItem(EXCLUDE_FILTERS_KEY, '{"deadCondition":false}')`
   (use the real key), then reload. "Exclude dead" is ticked and the key has
   gone.
2. Untick it in the Refine tree count modal. The count goes up. Reload: it's
   ticked again.
3. Untick it, then press Reset. It's ticked again and the count drops.
