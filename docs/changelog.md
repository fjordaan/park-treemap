# What's new in Park Tree Map

A plain-English look back at how the map has grown since it launched in May
2026, for anyone curious what's changed.

## December 2026

- **Centre on my location.** A new button under the zoom buttons moves the
  map to where you're standing. Starting "Add a tree" also closes any open
  popup, and "Tap on map" zooms in on you if you're in the park.
- Tags typed on a phone are no longer lost if the keyboard doesn't turn
  them into a tag before you save.
- **Tree spread and height.** Turn on "Show spread" in Filters to see each
  tree's canopy drawn as a circle on the map, sized to its actual spread, or
  "Show height" to label each measured tree with its height. Enrolled
  contributors can click "Set spread" in a tree's popup and click the edge
  of its canopy to record it, or "Set height" to estimate a tree's height
  using the forester's stick method — give your distance from the tree via
  GPS, a tap on the map, or a typed number.
- Seasonal interest months, Form, and Condition now show as neat pills in
  the popup, and the links row is tidier – a pin icon for Google Maps, and
  tooltips on the short link labels.
- Added a **Short name** field directly to the "Add a tree" form, so you no
  longer need to set one afterwards via Edit.
- **Double-tap to zoom** now works on iPhone, not just double-clicking on
  desktop.
- **iNaturalist links.** A new *iNat link* column, after
  *Wikipedia link*, shows as an "iNat" link in the tree's popup, and a
  "Has iNat entry" filter appears under Other. To use it on an existing
  map, insert a column with that exact name in your Trees tab.
- A **"Has number"** filter under Other shows only trees with something in
  the Number column. It only appears on maps where some trees have a number.
- **iNaturalist photos load faster.** If you link to photos on
  iNaturalist, the popup now loads a small version and saves the large one
  for when you open the photo full-screen.
- A couple of reliability fixes: the "Exclude dead" tree-count setting no
  longer gets stuck unticked, and shared tree links stay accurate even
  after a tree has been repositioned more than once.
- **Show your own spreadsheet columns.** Added a `CUSTOM_FIELDS` setting in
  `config.js` to show one of your own columns — e.g. your park's own
  numbering scheme, or a species grouping — in the Add/Edit forms, the tree
  popup, and/or as a dropdown filter, without editing `index.html`. See
  [docs/05 Adding columns of your own](05-database-fields.md#adding-columns-of-your-own).
- **Search covers your own popup columns too.** The search box now also
  looks in any `CUSTOM_FIELDS` column shown in the popup, e.g. a
  Description column, as well as names, numbers and Notes.
- **Permanent tree links.** Every tree now gets a short, permanent ID the
  first time it's added or edited through the map, replacing its old
  coordinate-derived Ref as the thing a shared link points at. Once a tree
  has one, repositioning it never changes its link again.
- The permanent ID column is now simply called **`Ref`** (previously
  `Tree ID`), and the old coordinate-derived column is now **`OldRef`**
  (previously `Ref`) — so the column name, the `?ref=` link, and the
  popup's "Ref" label all mean the same thing again.
- Edit, Delete, Add photo, Set spread, and Set height now show for every
  tree, including one added by importing rows directly into the sheet
  that hasn't been touched through the map yet — not just ones that
  already had a Ref or OldRef.
- The stick figure marking your own location is bolder and a little
  larger, with a crisp white outline — easier to tell apart from tree
  markers and to see on dark map tiles.
- Fixed a bug where an old shared link to a tree could stop working if
  the tree was moved more than once after it got a permanent link.
- Fixed a bug where History panel entries for a tree with a permanent
  link sometimes showed the tree's name without a link.
- **Faster, more reliable photos.** Photos you've uploaded through the app
  now load from a proper content delivery network instead of being linked
  directly from GitHub, which could intermittently fail or load slowly.
- Fixed a bug where a tree with a long Notes entry (or a long custom
  field) could show up in a tall, narrow popup instead of a normal-width
  one.

## November 2026

- **No more 4-photo cap.** Add as many photos to a tree as you like – the
  popup shows the first four with a "+N" badge, and the lightbox lets you
  browse (and, if you're an enrolled contributor, reorder or delete) every
  photo.
- **Shared tree links keep working after a tree is repositioned.**
  Previously, moving a tree's pin could quietly break a link someone had
  bookmarked or shared. It now finds the tree at its new spot instead.
- A few small polish fixes: tidier buttons in the photo viewer, and a
  couple of visual glitches ironed out.

## September – October 2026

- **Added a History panel** – a running log of every tree added, edited,
  moved, or photographed, open from the Info panel. Handy for seeing what's
  changed and when.
- Reliability improvements: photo loads now retry automatically if the
  first attempt fails, and an enrolment link is checked straight away
  instead of only failing later when you try to use it.

## August 2026

- **Nearby parks discovery.** Zoom out far enough and you'll see other Park
  Tree Map parks nearby, with a tap-through link. Bayonne Park, Lillie Road
  Recreation Ground, Fulham Cemetery, and Normand Park have all joined.
- **Added free-text search**, so you can jump straight to a specific tree
  by name or number.
- **Photo dates.** Uploaded photos keep their original camera date, shown
  in the lightbox.
- **Swipe to browse photos** on touchscreens.
- **"Refine tree count"** – exclude certain trees (e.g. ones that have
  died) from the headline count without hiding them from the map.
- The project's brochure/about page moved to its own site,
  [parktreemap.org](https://parktreemap.org/).

## June – July 2026

- **Reposition a tree** by tapping its new spot on the map, if it was
  placed slightly wrong.
- Scientific-name autocomplete suggests the matching common name while
  adding a tree.
- **Zoom and pan photos** in the lightbox with a tap and drag.
- **Edit and delete trees** directly from the map, for enrolled
  contributors.
- A loading spinner now shows during saves, so it's clear something's
  happening.

## May 2026 – Launch

- Park Tree Map launches: an interactive map of a park's trees, with
  species, tags, notes, and photos.
- **Trusted contributors** – enrol specific devices (yours, your
  volunteers') to add trees and photos directly from the map, without
  opening it up to anyone passing by.
- Photos can be added to a tree after it's first logged, not just when
  it's created.
- **Seasonal interest** – tag which months a tree looks its best, and
  filter the map by season.
- A one-tap share link, and an About panel with the park's description and
  contact details.
