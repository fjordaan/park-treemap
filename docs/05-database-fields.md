# Database fields

Every tree is one row in the `Trees` worksheet of your Google Sheet. Each row
has a set of columns — most are optional. You can edit them directly in the
spreadsheet at any time, and the map will pick up your changes within a
minute or two (after a refresh).

## Columns

| Column                  | What it's for                                                                                                       |
|-------------------------|---------------------------------------------------------------------------------------------------------------------|
| **Ref**                 | A permanent ID, assigned automatically the first time a tree is added or edited through the map. **Don't type into this column.** It never changes — not even if the tree is later repositioned — so it's what a shared tree link keeps working against. Blank on a row nobody has touched through the map yet; that's expected, not a fault. |
| **Number**              | A human-friendly number you assign to trees (e.g. an inventory number). Optional.                                   |
| **Photos**              | Comma-separated photo references. See *Photos* below.                                                               |
| **Scientific name**     | e.g. `Quercus robur`. The first word is the *genus*; the map colours each genus distinctly.                         |
| **Common name**         | e.g. `English oak`.                                                                                                 |
| **Short name**          | A shorter alternative for filtering, e.g. `Oak`.                                                                    |
| **Other names**         | Any other names by which this tree is known you want to show in the popup.                                          |
| **Latitude**            | A decimal latitude. The "Add a tree" flow fills this in for you.                                                    |
| **Longitude**           | A decimal longitude. Same.                                                                                          |
| **Notes**               | Free-text observations.                                                                                             |
| **Tags**                | Comma-separated tags. See *Special tags* below.                                                                     |
| **Year planted**        | Used to display the tree's age.                                                                                     |
| **Est. year planted**   | Estimated planting year, when the actual year isn't known.                                                          |
| **Year died**           | If set, the age calculation uses this as the end year instead of the current year.                                  |
| **Form**                | e.g. *Standard*, *Multi-stem*, *Shrub*. Drives the *Form* filter.                                                   |
| **Condition**           | e.g. *Good*, *Fair*, *Poor*, *Dead*. Drives the *Condition* filter.                                                 |
| **Months (Seasonal interest)** | Comma-separated month names when this tree has visible seasonal interest (e.g. `Apr, May` for blossom).        |
| **TSO link**            | Full URL to the species' page on [Trees and Shrubs Online](https://www.treesandshrubsonline.org).                   |
| **Wikipedia link**      | Full URL to the species' Wikipedia page. Shown as a link in the popup.                                              |
| **iNat link**           | Full URL to this tree's observation on [iNaturalist](https://www.inaturalist.org), or to the species' page there. Shown as an *iNat* link in the popup. You can list several, comma-separated. |
| **Identification link** | One or more comma-separated URLs that helped identify the tree, if different. E.g. [TreeGuideUK](https://www.treeguideuk.co.uk/) |
| **Google Maps link**    | A link to the location on Google Maps. **Auto-filled by a sheet formula** — don't type into this column.            |
| **OldRef**               | Legacy reference for each tree, computed from its coordinates. **Auto-filled by a sheet formula** — don't type into this column. Used only as a fallback until a tree has a Ref (above); not something you need to look at. |

## Special tags

The `Tags` and `Condition` columns understand a few values specially:

- **`New`** — any tag containing the word "New" (e.g. `New`, `New 2025`,
  `New 2026`) gives the tree a distinctive diamond-shaped marker and gets it
  its own filter group called *New trees*. The year suffix is optional but
  recommended — it lets you filter and celebrate new plantings by year.
- **`Native`** — if any tree in your sheet has this tag, it creates an extra *"Non-native"* option that hides trees with the
  `Native` tag. Useful for groups documenting non-native pressure.
- **`Self-sown`** — same idea: adds a *"Hide self-sown"* option.
- **`TBC`** — the tree's marker becomes a question mark (still working out
  what species it is).
- **`Highlight`** (or **`Notable`**) — the marker becomes a star (a tree you
  want visitors to notice).
- **`Dead`** condition — if the tree's `Condition` is `Dead`, the marker
  becomes a grey square regardless of any other tags.

All of these are case-insensitive and based on whole-word matching, so
`Renewed` won't accidentally match `New`.

## Case-insensitive merging

The `Tags`, `Condition`, and `Form` columns are compared case-insensitively
throughout the app:

- `Native`, `native`, and `NATIVE` count as the **same tag**. The filter
  panel shows one row using the **first capitalisation it sees** in the
  spreadsheet.
- Same for `Good` / `good`, `Standard` / `standard`, and so on.
- The original casing is preserved in the spreadsheet and in the popup pill
  for each tree — so a tree typed as `native` still shows `native` in its
  popup; only the filter row merges them.
- The `Ref`, `OldRef`, `Scientific name`, `Common name`, `Short name`, and
  `Photos` columns are **not** case-folded — they're matched exactly. (Scientific
  names in particular should always use the standard capitalisation, e.g.
  `Quercus robur`, never `quercus robur`.)

## Photos

The `Photos` column accepts a comma-separated list of values. You can mix
and match **two kinds**:

### Option 1 — Upload a photo via the map

Tap the *+ Add a tree* or *+📷 Add photo* button on the map and pick a
photo. It's stored in your repository's `photos/` folder and the cell
automatically gets a reference like `photos/t-abc123-1.jpg`.

### Option 2 — Paste a URL to a photo hosted somewhere else

Just paste any publicly-accessible image URL into the `Photos` cell, for
example a photo from Flickr, Wikimedia Commons, your group's own
website, or a Google Photos shared album. The map fetches and displays
it directly. **No GitHub upload is involved**, so adopters who plan to
use this method only can skip the `GITHUB_TOKEN` step in
[docs/03](03-apps-script.md).

> 💡 Using Google Photos? It works, but the photo has to be in a
> **shared album** for the URL to be public — see
> [docs/13](13-google-photos.md) for the step-by-step.

> ⚠️ **No attribution, ever.** The map has no field for a photographer's
> name or a licence, and there's no plan to add one — by uploading a
> photo (Option 1) you're accepting it'll show up anonymously, with no
> credit.
>
> That matters even more for **Option 2**: before linking to someone
> else's photo, make sure you actually have the right to use it — your
> own photos, openly-licensed ones (e.g. CC0), or ones you have explicit
> permission for. There's nowhere on the map to record a licence or a
> credit next to it, so only link to a photo you'd be comfortable using
> without either.

### Mixing the two

You can put both kinds in the same cell, comma-separated:

```
https://lh3.googleusercontent.com/…, photos/t-abc123-1.jpg
```

The map displays them in the order you list them.

## "Don't touch these"

The `OldRef` and `Google Maps link` columns are powered by a single
`ARRAYFORMULA` cell at the top of each column (row 2). One cell projects
the computed value into every row of that column, so as you add trees the
OldRef and Google Maps link fields fill in automatically.

**Row 2 is reserved for these formula cells.** Tree data starts at
**row 3**. Don't:

- paste over the two ARRAYFORMULA cells in row 2,
- type a tree's Scientific name or Common name into row 2 (it would
  cause that row to sort away from the top and break the array
  projection),
- insert blank rows below row 2 to "pad" the sheet (they count as
  "used" for the Apps Script's last-row check, so new trees end up
  appended far below where you expect).

If a row appears **without** an OldRef or Google Maps link, the
ARRAYFORMULA cell at the top of one of the columns has been
overwritten. Fix:

1. Open the [template spreadsheet](https://docs.google.com/spreadsheets/d/1PVzp_l5RKAYZDWJrBaZ0418P7LMPQKsEIBxTov6Znd0/edit).
2. Click row 2 of the `OldRef` column (or the `Google Maps link` column,
   whichever is broken). Copy the formula from the formula bar at the top.
3. Paste it into row 2 of the same-named column in your own sheet.

Only the **single cell at row 2** holds the formula — don't paste it
down into other rows; that breaks the array projection.

`Ref` is a plain column, not a formula, so it isn't affected by any of
the above — it's simply written directly into each row's own cell by the
app, once that row is first added or edited through the map.

## Keep the Trees tab first

The map reads the `Trees` tab's data by its **position** (the first tab in
the spreadsheet), not by its name — so the `Trees` tab must stay the
leftmost tab. If you add other tabs of your own (e.g. a `Summary` tab),
add them *after* `Trees`, never before it.

This doesn't apply to any other tab: `Feedback` and `History` (both
created automatically) can move anywhere relative to each other or to
tabs you add yourself — only `Trees`' position matters.

## Keeping the sheet sorted

The sheet is much easier to read when it's sorted by Scientific name. The
Apps Script does this automatically every time a tree is added via the
map's *"+ Add a tree"* button. If you paste rows or edit names **directly
in the spreadsheet** and want to re-tidy, click any cell and use
**Data → Sort sheet → Sort sheet by column C (Scientific name) → A → Z**.

## Adding columns of your own

If you want to track something the template doesn't have — say, *Sponsor* or
*Memorial dedication* — just add a new column. Use **Insert column**
(right-click an existing column header) rather than pasting a new one in:
inserting keeps the row-2 `Ref` and `Google Maps link` formulas pointing at
the right columns. Where you insert it otherwise doesn't matter — the map
and the Apps Script both find columns by name, not position.

The map ignores columns it doesn't recognise by default, so adding one won't
break anything. To actually show it — in the Add/Edit forms, the tree popup,
and/or as a dropdown filter — add it to `CUSTOM_FIELDS` in `config.js`:

```js
const CUSTOM_FIELDS = [
  { column: 'Sponsor', label: 'Sponsor', inForm: true, inPopup: true },
  { column: 'Group',   label: 'Group',   inFilter: true },
];
```

`column` must match the spreadsheet header exactly. Each of `inForm`,
`inPopup`, `inFilter` defaults to `false` — turn on only what you need.
`inForm` adds a plain-text field to **both** the Add-tree and Edit-tree
forms (inside their "More fields…" section) — there's no way to show it on
only one of the two. `inForm` fields need you to redeploy your Apps Script
once (see [Updating the Apps Script](11-keeping-up-to-date.md#updating-the-apps-script))
before edits made in the forms actually save — `inPopup`/`inFilter` work
immediately, no redeploy needed.

There's also `inLabel`, also `false` by default, which adds the column's value
to the tree's label on the map (when labels are shown), after the Number,
e.g. for a second ID your park keeps alongside the Number.

For anything fancier than plain text — your own formatting, a tag-style
multi-value field, etc. — edit the popup logic in `index.html` yourself (see
`buildPopup` near the middle of the file).
