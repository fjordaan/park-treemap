# Adding & managing trees

There are two ways to add trees to your map:

1. **From the map** — click *"+ Add a tree"* and pick a location. Best for
   adding trees in the field on your phone, or visually placing them.
2. **Directly in the spreadsheet** — open your Google Sheet and type a new
   row. Best for bulk-importing or pasting from another source.

Both are fine. Both feed the same sheet.

## Adding from the map

> 💡 The *"+ Add a tree"* button only appears on devices you've
> [enrolled as a contributor](12-trusted-contributors.md#enrolling-devices).
> If you don't see it, open the magic link your map admin gave you
> once on each device. (Unless your map is configured as fully open
> — see [docs/12](12-trusted-contributors.md) — in which case the
> button is visible to everyone.)

1. Open your map (`https://your-username.github.io/your-repo/`).
2. Click **"+ Add a tree"** in the filter panel (or on the welcome card if
   the sheet is empty). A small dialog appears with two ways to place the
   tree:
   - **📍 Current location** — uses your phone's GPS. Best when standing
     next to the tree.
   - **🗺️ Click on map** — places the tree wherever you tap. A reminder
     bar at the bottom of the screen tells you what to do next; tap
     **Cancel** there if you change your mind. Tip: switch to
     *Satellite* in the bottom-left layer control to see the canopy and
     place accurately.
4. Fill in the form. **Scientific name** is the most important field; the
   rest are optional and can be added later.
5. Optionally attach **as many photos as you like**. Two ways:
   - **📁 Choose photos** — pick from your camera roll or files.
   - **📷 Take photo** — opens your camera (on mobile devices). After taking,
     it goes into the same row.
6. Click **Submit**. The form shows the upload progress. You'll see a
   *"Submitted! Thank you."* message when the row lands in the sheet.

> ⚠️ Only add photos you have the right to use — the map doesn't record a
> photographer's name or licence anywhere. See [docs/05 Photos](05-database-fields.md#photos).

The new tree won't appear on the map immediately — the map only loads from
the sheet at page-load. Refresh after a few seconds and your tree will be
there.

> 💡 Prefer to host photos elsewhere (Google Photos, Flickr, your group's
> website, …)? You can paste any public image URL straight into the
> `Photos` cell of the spreadsheet — see
> [docs/05 Photos](05-database-fields.md#photos) for the two-options
> overview and [docs/13](13-google-photos.md) for the Google Photos
> specifics.

## Adding photos to an existing tree

Forgot to attach photos when you first added the tree? Want to add another
photo a few months later? Open the tree's popup and look for the **+📷
Add photo** button in the photo area:

- If the tree has **0–3 photos**, a dashed slot reading *"+📷 Add photo"*
  sits alongside them.
- If the tree already has **4 or more photos**, the popup only shows the
  first 4 (with a *"+N"* badge over the last one if there are more — tap
  any thumbnail to browse the full set full-screen), and *"Add photo"*
  folds into a small **+** button in the corner of the last thumbnail
  instead, to save space.

There's no upper limit — add as many as you like.

Tap the slot (or the **+** corner button), choose *📁 Choose photo* or
*📷 Take photo*, pick or take your picture, and the new photo appears in
the popup once the upload finishes.

> 💡 The *"+📷 Add photo"* slot only appears on devices
> [enrolled as contributors](12-trusted-contributors.md#enrolling-devices),
> or on any device if your map is configured as fully open. Other
> visitors only see existing photos.

## Removing a photo from a tree

If you're enrolled as a contributor, each uploaded photo in the popup
has a small **trash icon** in its top-right corner. Tap it, confirm
**OK** in the prompt, and the photo disappears from the popup. Behind
the scenes the file is removed from your GitHub repo *and* its path is
stripped from the tree's `Photos` cell — no spreadsheet tidy-up
required.

> 💡 The trash icon only appears on photos hosted in your repo. Photos
> linked from elsewhere (Google Photos, Flickr, your group's website,
> …) don't show it — remove those at their original home and then
> clear the URL from the `Photos` cell yourself.

One thing to know: the file stays in your repository's history even
after deletion (this is just how git works). For ordinary tidying
that's fine; for genuinely sensitive content the only complete removal
is to delete the whole repository.

## Adding from the spreadsheet

1. Open your sheet.
2. Type values into a new row. The `Ref` and `Google Maps link` columns will
   fill in automatically thanks to the template formulas — leave them alone.
3. At minimum, fill `Latitude`, `Longitude`, and `Scientific name`.

> 💡 **Tip:** to grab coordinates from the map, click the **"Copy coords"**
> button in the filter panel, then click the tree's location on the map. The
> latitude and longitude are copied to your clipboard, ready to paste into
> the two cells.

## Keeping the sheet sorted

The Apps Script re-sorts the sheet by Scientific name automatically every
time someone adds a tree via the **"+ Add a tree"** button in the map.

If you add or edit rows **directly in the spreadsheet**, the sort won't
update on its own. To put everything back in order:

1. Click any cell in the data.
2. **Data → Sort sheet → Sort sheet by column C (Scientific name) → A → Z.**

Row 2 stays put even though it's included in the sort, because its
Scientific name and Common name are empty (and so it sorts to the top).
Just don't type a tree's name into row 2.

## Editing trees

Open the tree's popup by clicking or tapping its marker, then click **Edit**.
A form lets you update any of the tree's details — click **Save changes**
when done.

> 💡 The **Edit** button only appears on
> [enrolled devices](12-trusted-contributors.md#enrolling-devices).
> You can also edit the row directly in the spreadsheet.

## Removing trees

Two ways:

- **From the map**: open the popup, click **Edit**, then **Delete tree** at
  the bottom of the form. This removes the row from the sheet and deletes
  any uploaded photos in one step.
- **From the spreadsheet**: delete the row. If the tree has uploaded photos,
  remove them via the trash icon in the popup first (see
  [Removing a photo from a tree](#removing-a-photo-from-a-tree)) — otherwise
  the files stay in your repo.

Rather than deleting, you can set `Condition` to `Dead`. Dead trees stay on
the map as grey squares so you can track losses over time.

## Mobile-specific tips

- **Camera shortcuts**: on iOS Safari, the *"Take photo"* button opens the
  camera directly. You may need to grant Safari camera permission the first
  time. On Android, the same button works the same way in Chrome.
- **Install as an app**: a banner appears at the bottom of the map after a
  few visits. Installing it (or *Add to Home Screen* on iOS) removes the
  browser bars and gives you a real app icon.

## Photo upload tips

- Photos are automatically resized to a max 1600px on the longest edge and
  re-encoded as JPEG. A typical phone photo (8 MB) ends up around 1 MB.
- The upload is invisible to most adopters: photos are committed to your
  GitHub repository via the Apps Script behind the scenes. If you ever need
  to check, look in `photos/` in your repo — files are named like
  `t-abc123-1.jpg`.
- If a photo upload fails (network drop, expired token, etc.), the form
  continues and submits the tree without that photo. You can re-upload later
  by editing the spreadsheet's `Photos` cell directly.
- **Date and location are preserved.** The upload process reads the photo's
  original date/time and GPS coordinates (if present) and writes them back
  into the stored JPEG, so the file remains useful if saved or shared
  independently. If the photo has no GPS tag, the tree's own coordinates are
  used as a fallback. When you open a photo full-screen, the date it was taken
  is shown as an overlay in the bottom-left corner.
