# Ticket: Warn before discarding unsaved Add/Edit tree changes

## Summary

In the Add tree and Edit tree modals, clicking the backdrop (outside the
modal) or pressing Esc closes the modal at once, and any edits are lost
without warning.

Instead, if the form has changed since the modal opened, ask "Discard your
changes to this tree?" first. If nothing changed, close silently as now.
The **Cancel** button is a deliberate choice, so it still closes without
asking.

Implemented in fc-treemap in commit `a1562b1` ("Warn before discarding
unsaved Add/Edit tree changes").

**Difference from fc-treemap:** park-treemap's Add tree modal also takes
photos (`pendingPhotos`). A photo added before closing counts as a change,
so the check below includes it.

---

## Implementation (index.html)

### 1. The guard

Add it just before `closeAddTreeModal()` (line 4207):

```js
  // ── Unsaved-changes guard for the Add/Edit tree modals ───────────────────────
  // Clicking the backdrop or pressing Esc closes a modal; if its form has
  // changed since it opened, ask first. (Cancel is a deliberate choice, so it
  // closes without asking.) Tagify fields keep their tags in the underlying
  // named input, so comparing named fields covers them too.
  let addTreeFormSnapshot = null, editTreeFormSnapshot = null;

  function treeFormState(formId) {
    const form = document.getElementById(formId);
    const fields = [...form.elements]
      .filter(el => el.name && el.type !== 'hidden' && el.type !== 'file')
      .map(el => [el.name, el.type === 'checkbox' ? el.checked : el.value]);
    // Photos picked in Add tree live in pendingPhotos, not in a form field.
    if (formId === 'add-tree-form') fields.push(['photos', pendingPhotos.map(p => p.filename)]);
    return JSON.stringify(fields);
  }

  function okToDiscard(formId, snapshot) {
    if (snapshot === null || treeFormState(formId) === snapshot) return true;
    return confirm('Discard your changes to this tree?');
  }

  function requestCloseAddTreeModal() {
    if (okToDiscard('add-tree-form', addTreeFormSnapshot)) closeAddTreeModal();
  }

  function requestCloseEditTreeModal() {
    if (okToDiscard('edit-tree-form', editTreeFormSnapshot)) closeEditTreeModal();
  }
```

`pendingPhotos` is declared at line ~4218, after this block. That's fine,
because it's only read when the functions run.

### 2. Take a snapshot when each modal opens

- **`openAddTreeModal`**, just before the focus line (4196). This must come
  after the form reset, the Tagify `removeAllTags()` calls and
  `resetPendingPhotos()`:

  ```js
      addTreeFormSnapshot = treeFormState('add-tree-form');
  ```

- **`openEditTreeModal`**, just before the focus line (4621), after the
  fields and Tagify tags are filled in:

  ```js
      editTreeFormSnapshot = treeFormState('edit-tree-form');
  ```

### 3. Route the backdrop and Esc through the guard

- **Backdrops** (lines 1514 and 1588):
  - `onclick="closeAddTreeModal()"` → `onclick="requestCloseAddTreeModal()"`
  - `onclick="closeEditTreeModal()"` → `onclick="requestCloseEditTreeModal()"`
- **Esc handler** (lines 4999–5000):

  ```js
      if (isEditTreeModalOpen())         { requestCloseEditTreeModal(); return; }
      ...
      if (addTreeState === 'modal-open') { requestCloseAddTreeModal(); return; }
  ```

Leave the Cancel buttons, and the closes after a successful save, calling
`closeAddTreeModal()` / `closeEditTreeModal()` directly.

## Testing

1. Open Edit tree and click outside without changing anything. It closes
   without asking.
2. Change Notes and click outside. It asks.
   - Answer "Cancel": the modal stays open with the edit.
   - Press Esc and answer "OK": it closes.
3. Reopen the same tree. The discarded edit is gone, and clicking outside
   closes without asking.
4. Add or remove a tag only. It asks.
5. Add tree: open it and click outside. It closes without asking. Type a
   species, or add a photo, then click outside. It asks.
6. The Cancel button always closes without asking.
