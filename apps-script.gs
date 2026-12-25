/**
 * Park Tree Map — combined Apps Script Web App
 *
 * Handles these browser actions via a single Web App URL:
 *   1. action: 'feedback'      → appends a row to the Feedback sheet
 *   2. action: 'addTree'       → appends a row to the Trees sheet and sorts by Scientific name
 *   3. action: 'uploadPhoto'   → writes a base64-encoded image into the GitHub repo
 *   4. action: 'appendPhotos'  → adds photo paths to an existing tree's Photos cell
 *   5. action: 'deletePhoto'   → removes a photo from GitHub and strips it from the Photos cell
 *   6. action: 'editTree'        → updates editable fields of an existing tree row
 *   7. action: 'deleteTree'      → deletes a tree's repo photos and removes its spreadsheet row
 *   8. action: 'repositionTree'  → updates the Latitude and Longitude of an existing tree
 *   9. action: 'reorderPhotos'   → rewrites the order of paths in an existing tree's Photos cell
 *
 * Every action above except 'uploadPhoto' and 'validateToken' also appends a
 * row to the History sheet (created on first use) — see appendHistory().
 *
 * SETUP
 * -----
 * 1. In script.google.com create a new project and paste this entire file.
 * 2. Project Settings → Script Properties — add the following keys:
 *      SHEET_ID       (the long ID of your Google Sheet)
 *      GITHUB_TOKEN   (a fine-grained Personal Access Token with
 *                      "Contents: Read and write" permission on the repo)
 *      GITHUB_REPO    (e.g. "your-org/your-repo")
 * 3. Deploy → New deployment → type "Web app":
 *      Execute as: Me
 *      Who has access: Anyone
 * 4. Copy the deployment URL and paste it into APPS_SCRIPT_URL in index.html.
 *
 * NOTE: The browser reads this script's JSON response directly (a plain
 *       fetch works fine against the deployed web app — no CORS issues), so
 *       every error returned here (e.g. jsonResponse({status:'error', ...}))
 *       is shown to the user, not just logged. Errors are still visible here
 *       too (View → Executions) if you need the full stack. If photo uploads
 *       stop working, check the script logs and PAT expiry first.
 */

const TREES_SHEET    = 'Trees';
const FEEDBACK_SHEET = 'Feedback';
const HISTORY_SHEET  = 'History';
const GITHUB_BRANCH  = 'main';
const PHOTOS_DIR     = 'photos';

function sheetId()      { return PropertiesService.getScriptProperties().getProperty('SHEET_ID'); }
function githubToken()  { return PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN'); }
function githubRepo()   { return PropertiesService.getScriptProperties().getProperty('GITHUB_REPO'); }

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Trusted-contributor check. Returns a response to return early, or null
// when the request is allowed to proceed.
//   • If the CONTRIBUTOR_TOKEN Script Property is unset → all submissions
//     are accepted (back-compat / open mode).
//   • If it is set → the request's `token` field must match exactly.
function requireContributorToken(data) {
  const expected = PropertiesService.getScriptProperties()
    .getProperty('CONTRIBUTOR_TOKEN');
  if (!expected) return null;
  if (!data.token || data.token !== expected) {
    return jsonResponse({ status: 'error', message: 'Not authorised' });
  }
  return null;
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    switch (data.action) {
      case 'feedback':      return handleFeedback(data);
      case 'validateToken': return requireContributorToken(data) || jsonResponse({ status: 'ok' });
      case 'addTree':       return requireContributorToken(data) || handleAddTree(data);
      case 'uploadPhoto':   return requireContributorToken(data) || handleUploadPhoto(data);
      case 'appendPhotos':  return requireContributorToken(data) || handleAppendPhotos(data);
      case 'deletePhoto':   return requireContributorToken(data) || handleDeletePhoto(data);
      case 'reorderPhotos': return requireContributorToken(data) || handleReorderPhotos(data);
      case 'editTree':          return requireContributorToken(data) || handleEditTree(data);
      case 'deleteTree':        return requireContributorToken(data) || handleDeleteTree(data);
      case 'repositionTree':    return requireContributorToken(data) || handleRepositionTree(data);
      default:              return jsonResponse({ status: 'error', message: 'Unknown action: ' + data.action });
    }
  } catch (err) {
    Logger.log('doPost error: ' + err);
    return jsonResponse({ status: 'error', message: String(err && err.message || err) });
  }
}

// Optional: visiting the Web App URL in a browser returns a simple OK so
// adopters can sanity-check that the deployment is reachable.
function doGet() {
  return jsonResponse({ status: 'ok', message: 'Park Tree Map Apps Script is running.' });
}

// ── Feedback ──────────────────────────────────────────────────────────────────
function handleFeedback(data) {
  const ss = SpreadsheetApp.openById(sheetId());
  let sheet = ss.getSheetByName(FEEDBACK_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(FEEDBACK_SHEET);
    sheet.appendRow(['Timestamp', 'Ref', 'Tree', 'Comment']);
  }
  sheet.appendRow([new Date(), data.ref || '', data.tree || '', data.comment || '']);
  return jsonResponse({ status: 'ok' });
}

// ── History log ───────────────────────────────────────────────────────────────
// A static, append-only log read by the map's History panel. Nothing reads
// git or re-derives past state — every mutation below writes its own row at
// the moment it happens. `count` is only meaningful for 'appendPhotos' (more
// than one photo can be added in a single call); leave it undefined elsewhere.
// `prevRef` is only meaningful for 'repositionTree' — it records this
// tree's OldRef from just *before* this move (OldRef is lat/lng-derived, so
// moving a tree changes it even after it has a permanent Ref), while `ref`
// is the move's permanent Ref. A tree moved more than once since getting a
// Ref ends up with one History row per move, each linking that move's
// pre-move OldRef to the same permanent Ref — so an old link resolves in
// one lookup regardless of which of its past OldRefs it used, via
// resolveStaleRef() in index.html, which a stale shared/bookmarked tree
// URL falls back to.
function appendHistory(action, ref, treeLabel, count, prevRef) {
  const ss = SpreadsheetApp.openById(sheetId());
  let sheet = ss.getSheetByName(HISTORY_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(HISTORY_SHEET);
    sheet.appendRow(['Timestamp', 'Action', 'Ref', 'Tree', 'Count', 'Prev Ref']);
  } else {
    // Sheets created before 'Prev Ref' existed — add the column in place so
    // existing rows and their positions are undisturbed.
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    if (headers.indexOf('Prev Ref') === -1) {
      sheet.getRange(1, headers.length + 1).setValue('Prev Ref');
    }
  }
  sheet.appendRow([new Date(), action, ref || '', treeLabel || '', count || '', prevRef || '']);

  // Ref and Prev Ref as text: the map reads History through gviz, which
  // types a column from most of its values and blanks the rest, so a mix
  // of numeric OldRefs and permanent Refs would lose the Refs.
  const appendedHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const last = sheet.getLastRow();
  ['Ref', 'Prev Ref'].forEach(name => {
    const c = appendedHeaders.indexOf(name) + 1;
    if (c) {
      const cell = sheet.getRange(last, c);
      const v = cell.getValue();
      cell.setNumberFormat('@').setValue(v === '' ? '' : String(v));
    }
  });
}

// ── Add tree ──────────────────────────────────────────────────────────────────
function handleAddTree(data) {
  const ss    = SpreadsheetApp.openById(sheetId());
  const sheet = ss.getSheetByName(TREES_SHEET);
  if (!sheet) return jsonResponse({ status: 'error', message: 'Sheet "' + TREES_SHEET + '" not found' });

  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const col = name => headers.indexOf(name); // 0-based; -1 if missing

  // Map JSON payload keys to spreadsheet column names. Any column the sheet has
  // but the browser didn't fill is left blank; the OldRef and Google Maps link
  // columns are typically populated by sheet formulas, so do not write them.
  const row = new Array(headers.length).fill('');
  const set = (colName, value) => {
    const i = col(colName);
    if (i >= 0) row[i] = value || '';
  };

  set('Latitude',          data.lat);
  set('Longitude',         data.lng);
  set('Scientific name',   data.sci);
  set('Common name',       data.common);
  set('Short name',        data.short_name);
  set('Tags',              data.tags);
  set('Notes',             data.notes);
  set('Year planted',      data.year_planted);
  set('Est. year planted', data.est_year_planted);
  set('Form',              data.form_field);
  set('Condition',         data.condition);
  set('Photos',            data.photos);
  Object.keys(data.customFields || {}).forEach(col => set(col, data.customFields[col]));

  // Assign a permanent Ref up front (if this sheet has the column) so it
  // can go straight into the row being appended — unlike OldRef, it doesn't
  // need a round-trip lookup after the fact.
  const idCol = col('Ref') + 1;
  const id = idCol ? genTreeId(sheet, idCol) : '';
  if (idCol) row[idCol - 1] = id;

  sheet.appendRow(row);

  // Sort the data range by Scientific name (ascending), with Common name
  // as a tiebreaker so trees missing a Scientific name still order
  // sensibly. Row 2 is reserved for the ARRAYFORMULA cells (OldRef + Google
  // Maps link) — moving that row would shift the array's relative
  // reference and break the projection — so it's explicitly excluded
  // from the sort range.
  const sciCol = col('Scientific name');
  const comCol = col('Common name');
  if (sciCol >= 0 && sheet.getLastRow() > 3) {
    const sortSpec = [{ column: sciCol + 1, ascending: true }];
    if (comCol >= 0) sortSpec.push({ column: comCol + 1, ascending: true });
    sheet.getRange(3, 1, sheet.getLastRow() - 2, sheet.getLastColumn())
         .sort(sortSpec);
  }

  appendHistory('addTree', id, data.tree);

  return jsonResponse({ status: 'ok', id: id });
}

// ── Upload photo ──────────────────────────────────────────────────────────────
function handleUploadPhoto(data) {
  if (!data.filename || !data.base64) {
    return jsonResponse({ status: 'error', message: 'Missing filename or base64' });
  }
  // Reject anything that tries to escape the photos/ directory.
  if (/[\\/]/.test(data.filename) || data.filename.indexOf('..') !== -1) {
    return jsonResponse({ status: 'error', message: 'Invalid filename' });
  }
  const path  = PHOTOS_DIR + '/' + data.filename;
  const repo  = githubRepo();
  const token = githubToken();
  if (!repo || !token) {
    return jsonResponse({ status: 'error', message: 'GITHUB_REPO and/or GITHUB_TOKEN script properties not set' });
  }
  const url  = 'https://api.github.com/repos/' + repo + '/contents/' + path;
  const body = {
    message: 'Add photo ' + data.filename + ' via park-treemap',
    content: data.base64,
    branch:  GITHUB_BRANCH
  };
  const resp = UrlFetchApp.fetch(url, {
    method: 'put',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + token,
      Accept:        'application/vnd.github+json'
    },
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });
  const code = resp.getResponseCode();
  if (code < 200 || code >= 300) {
    Logger.log('GitHub upload failed (' + code + '): ' + resp.getContentText());
    return jsonResponse({ status: 'error', code: code, message: resp.getContentText() });
  }
  return jsonResponse({ status: 'ok', path: path });
}

// ── Permanent tree IDs ─────────────────────────────────────────────────────────
// OldRef is derived from Lat/Lng by a single ARRAYFORMULA in row 2 that
// spills its result down through every row of the column — writing a
// literal value into any one of those cells would make Sheets refuse to
// spill into it ("Array result was not expanded..."), breaking OldRef for
// every tree, not just that row. So a permanent ID that survives
// repositioning lives in its own plain 'Ref' column instead, assigned by
// the app, never a formula. Trivially distinguishable from an OldRef
// string: OldRef always contains a literal '.', a generated Ref never does.
const TREE_ID_LENGTH = 6;
const TREE_ID_CHARS  = '0123456789abcdefghijklmnopqrstuvwxyz';

function randomTreeId() {
  let id = '';
  for (let i = 0; i < TREE_ID_LENGTH; i++) {
    id += TREE_ID_CHARS.charAt(Math.floor(Math.random() * TREE_ID_CHARS.length));
  }
  return id;
}

// Re-rolls on collision against every existing value in the Ref column.
function genTreeId(sheet, idCol) {
  const lastRow = sheet.getLastRow();
  const existing = lastRow < 3 ? [] :
    sheet.getRange(3, idCol, lastRow - 2, 1).getValues().map(r => String(r[0] || ''));
  let id;
  do { id = randomTreeId(); } while (existing.indexOf(id) !== -1);
  return id;
}

// Assigns this row a permanent Ref if it doesn't have one yet — migrating
// it off the lat/lng-derived OldRef the first time it's touched through the
// app — and returns the ID either way. A sheet with no 'Ref' column yet
// (not rolled out to this deployment) makes this a no-op returning '', so an
// out-of-order rollout just behaves like before instead of erroring.
function ensureTreeId(sheet, headers, rowNum) {
  const idCol = headers.indexOf('Ref') + 1;
  if (!idCol) return '';
  const cell = sheet.getRange(rowNum, idCol);
  const existing = String(cell.getValue() || '').trim();
  if (existing) return existing;
  const id = genTreeId(sheet, idCol);
  cell.setValue(id);
  return id;
}

// One-time, manually-run backfill — not wired to any doPost action. Run once
// per deployment (select it in the Apps Script editor's function dropdown,
// click Run) right after adding the 'Ref' column and redeploying, so
// every existing tree gets a stable ID immediately rather than only the ones
// that happen to get added/edited/repositioned afterwards — otherwise
// "Copy link to this tree" would keep handing out fragile OldRef-based links
// for any tree nobody happens to touch.
function backfillTreeIds() {
  const sheet = SpreadsheetApp.openById(sheetId()).getSheetByName(TREES_SHEET);
  if (!sheet) { Logger.log('Sheet "' + TREES_SHEET + '" not found'); return; }
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const idCol = headers.indexOf('Ref') + 1;
  if (!idCol) { Logger.log('No "Ref" column — add it to the sheet before running this.'); return; }
  const lastRow = sheet.getLastRow();
  if (lastRow < 3) { Logger.log('No tree rows to backfill.'); return; }
  const range  = sheet.getRange(3, idCol, lastRow - 2, 1);
  const values = range.getValues();
  const used = new Set(values.map(r => String(r[0] || '')).filter(Boolean));
  let assigned = 0;
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0] || '').trim()) continue;
    let id;
    do { id = randomTreeId(); } while (used.has(id));
    used.add(id);
    values[i][0] = id;
    assigned++;
  }
  range.setValues(values);
  Logger.log('Assigned a Ref to ' + assigned + ' row(s); ' + used.size + ' total.');
}

// One-off, run by hand: rewrites History's Ref and Prev Ref columns as text
// (see appendHistory). Safe to run again.
function convertHistoryRefsToText() {
  const sheet = SpreadsheetApp.openById(sheetId()).getSheetByName(HISTORY_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return;
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  ['Ref', 'Prev Ref'].forEach(name => {
    const c = headers.indexOf(name) + 1;
    if (!c) return;
    const range = sheet.getRange(2, c, sheet.getLastRow() - 1, 1);
    const vals = range.getDisplayValues(); // as shown, so 48033.21590 keeps its digits
    range.setNumberFormat('@').setValues(vals);
  });
  Logger.log('History Ref / Prev Ref now stored as text.');
}

// ── Locate a tree row by Ref ──────────────────────────────────────────────────
// Returns { rowNum, photosCol, headers } if the tree is found, or null
// otherwise. Matches against the permanent Ref column first, then the
// legacy lat/lng-derived OldRef (a compatibility shim for links shared
// before a tree had a Ref — safe to delete, along with this whole branch,
// once OldRef itself is retired), and finally — if lat/lng were given —
// against the tree's own coordinates. That last fallback is what lets a
// row with neither Ref nor OldRef (freshly imported, or touched for the
// first time after OldRef's formula is gone) still be found by any action
// that already has the tree loaded client-side. Shared by every mutating
// handler below.
// True if lat/lng are both present, i.e. usable as a fallback finder for a
// row with no Ref or OldRef yet.
function hasLatLng(lat, lng) {
  return lat !== undefined && lng !== undefined;
}

function findTreeRow(sheet, ref, lat, lng) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const oldRefCol = headers.indexOf('OldRef') + 1;
  const idCol     = headers.indexOf('Ref') + 1;
  const photosCol = headers.indexOf('Photos') + 1;
  const latCol    = headers.indexOf('Latitude') + 1;
  const lngCol    = headers.indexOf('Longitude') + 1;
  if (!photosCol) return { error: 'Photos column not found' };
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  if (ref && idCol) {
    const ids = sheet.getRange(2, idCol, lastRow - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (ids[i][0] && String(ids[i][0]) === String(ref)) {
        return { rowNum: i + 2, photosCol: photosCol, headers: headers };
      }
    }
  }
  if (ref && oldRefCol) {
    const refs = sheet.getRange(2, oldRefCol, lastRow - 1, 1).getValues();
    for (let i = 0; i < refs.length; i++) {
      if (refs[i][0] !== '' && String(refs[i][0]) === String(ref)) {
        return { rowNum: i + 2, photosCol: photosCol, headers: headers };
      }
    }
  }
  if (lat !== undefined && lng !== undefined && latCol && lngCol) {
    const targetLat = parseFloat(lat), targetLng = parseFloat(lng);
    if (!isNaN(targetLat) && !isNaN(targetLng)) {
      const vals = sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).getValues();
      for (let i = 0; i < vals.length; i++) {
        if (parseFloat(vals[i][latCol - 1]) === targetLat &&
            parseFloat(vals[i][lngCol - 1]) === targetLng) {
          return { rowNum: i + 2, photosCol: photosCol, headers: headers };
        }
      }
    }
  }
  return null;
}

// ── Append photos to an existing tree ─────────────────────────────────────────
// Used when a contributor adds a photo to a tree from inside its popup.
// Identifies the row by Ref and appends the new paths to the Photos cell.
// Wrapped in a script lock so two simultaneous appends to the same tree
// can't lose data.
function handleAppendPhotos(data) {
  if ((!data.ref && !hasLatLng(data.lat, data.lng)) || !Array.isArray(data.paths) || data.paths.length === 0) {
    return jsonResponse({ status: 'error', message: 'Missing ref or paths' });
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.openById(sheetId()).getSheetByName(TREES_SHEET);
    if (!sheet) return jsonResponse({ status: 'error', message: 'Sheet "' + TREES_SHEET + '" not found' });
    const row = findTreeRow(sheet, data.ref, data.lat, data.lng);
    if (row && row.error) return jsonResponse({ status: 'error', message: row.error });
    if (!row) return jsonResponse({ status: 'error', message: 'Tree not found: ' + data.ref });
    const id = ensureTreeId(sheet, row.headers, row.rowNum) || data.ref;
    const cell    = sheet.getRange(row.rowNum, row.photosCol);
    const current = String(cell.getValue() || '').trim();
    const existing = current ? current.split(',').map(s => s.trim()).filter(Boolean) : [];
    const next = existing.concat(data.paths).join(', ');
    cell.setValue(next);
    appendHistory('appendPhotos', id, data.tree, data.paths.length);
    return jsonResponse({ status: 'ok', photos: next, id: id });
  } finally {
    lock.releaseLock();
  }
}

// ── Is a photo path referenced by any other tree? ─────────────────────────────
// Adopters sometimes reuse the same uploaded photo on more than one tree by
// copying its path into another row's Photos cell. Deleting the file from
// GitHub in that case would silently break it everywhere else it's used, so
// callers check this first and only delete from GitHub when nothing else
// references the path.
function photoPathUsedElsewhere(sheet, path, excludeRowNum) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const photosCol = headers.indexOf('Photos') + 1;
  if (!photosCol) return false;
  const lastRow = sheet.getLastRow();
  if (lastRow < 3) return false;
  const vals = sheet.getRange(3, photosCol, lastRow - 2, 1).getValues();
  for (let i = 0; i < vals.length; i++) {
    const rowNum = i + 3;
    if (rowNum === excludeRowNum) continue;
    const paths = String(vals[i][0] || '').split(',').map(s => s.trim());
    if (paths.indexOf(path) !== -1) return true;
  }
  return false;
}

// ── Delete a photo from an existing tree ──────────────────────────────────────
// Strips the path from the tree's Photos cell, and also deletes the file from
// the GitHub repo via the Contents API — but only if no other tree's Photos
// cell still references that same path (see photoPathUsedElsewhere above).
// Wrapped in a script lock so it can't race with handleAppendPhotos on the
// same row.
function handleDeletePhoto(data) {
  if ((!data.ref && !hasLatLng(data.lat, data.lng)) || !data.path) {
    return jsonResponse({ status: 'error', message: 'Missing ref or path' });
  }
  // Reject anything that tries to escape the photos/ directory.
  if (data.path.indexOf('..') !== -1 || data.path.indexOf(PHOTOS_DIR + '/') !== 0) {
    return jsonResponse({ status: 'error', message: 'Invalid path' });
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.openById(sheetId()).getSheetByName(TREES_SHEET);
    if (!sheet) return jsonResponse({ status: 'error', message: 'Sheet "' + TREES_SHEET + '" not found' });
    const row = findTreeRow(sheet, data.ref, data.lat, data.lng);
    if (row && row.error) return jsonResponse({ status: 'error', message: row.error });
    if (!row) return jsonResponse({ status: 'error', message: 'Tree not found: ' + data.ref });
    const id = ensureTreeId(sheet, row.headers, row.rowNum) || data.ref;

    // 1) Delete the file from GitHub — unless another tree still uses it.
    if (!photoPathUsedElsewhere(sheet, data.path, row.rowNum)) {
      const repo  = githubRepo();
      const token = githubToken();
      if (!repo || !token) {
        return jsonResponse({ status: 'error', message: 'GITHUB_REPO and/or GITHUB_TOKEN script properties not set' });
      }
      const apiUrl = 'https://api.github.com/repos/' + repo + '/contents/' + data.path;
      const headers = {
        Authorization: 'Bearer ' + token,
        Accept:        'application/vnd.github+json'
      };
      const getResp = UrlFetchApp.fetch(apiUrl, {
        method: 'get',
        headers: headers,
        muteHttpExceptions: true
      });
      const getCode = getResp.getResponseCode();
      if (getCode === 404) {
        // File already gone in the repo — fall through and still tidy the sheet.
        Logger.log('Photo not in repo (already deleted?): ' + data.path);
      } else if (getCode < 200 || getCode >= 300) {
        Logger.log('GitHub GET failed (' + getCode + '): ' + getResp.getContentText());
        return jsonResponse({ status: 'error', code: getCode, message: getResp.getContentText() });
      } else {
        const sha = JSON.parse(getResp.getContentText()).sha;
        const delResp = UrlFetchApp.fetch(apiUrl, {
          method: 'delete',
          contentType: 'application/json',
          headers: headers,
          payload: JSON.stringify({
            message: 'Delete photo ' + data.path + ' via park-treemap',
            sha:     sha,
            branch:  GITHUB_BRANCH
          }),
          muteHttpExceptions: true
        });
        const delCode = delResp.getResponseCode();
        if (delCode < 200 || delCode >= 300) {
          Logger.log('GitHub DELETE failed (' + delCode + '): ' + delResp.getContentText());
          return jsonResponse({ status: 'error', code: delCode, message: delResp.getContentText() });
        }
      }
    } else {
      Logger.log('Photo still used by another tree, keeping file in repo: ' + data.path);
    }

    // 2) Strip the path from this tree's Photos cell.
    const cell    = sheet.getRange(row.rowNum, row.photosCol);
    const current = String(cell.getValue() || '').trim();
    const remaining = current
      ? current.split(',').map(s => s.trim()).filter(p => p && p !== data.path)
      : [];
    const next = remaining.join(', ');
    cell.setValue(next);
    appendHistory('deletePhoto', id, data.tree);
    return jsonResponse({ status: 'ok', photos: next, id: id });
  } finally {
    lock.releaseLock();
  }
}

// ── Reorder an existing tree's photos ─────────────────────────────────────────
// Rewrites the Photos cell to data.order, which must be exactly a permutation
// of what's there now — this guards against a stale client (an add/delete
// that landed in between the lightbox opening and the drag finishing)
// silently losing or duplicating a photo.
function handleReorderPhotos(data) {
  if ((!data.ref && !hasLatLng(data.lat, data.lng)) || !Array.isArray(data.order) || data.order.length === 0) {
    return jsonResponse({ status: 'error', message: 'Missing ref or order' });
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.openById(sheetId()).getSheetByName(TREES_SHEET);
    if (!sheet) return jsonResponse({ status: 'error', message: 'Sheet "' + TREES_SHEET + '" not found' });
    const row = findTreeRow(sheet, data.ref, data.lat, data.lng);
    if (row && row.error) return jsonResponse({ status: 'error', message: row.error });
    if (!row) return jsonResponse({ status: 'error', message: 'Tree not found: ' + data.ref });
    const id = ensureTreeId(sheet, row.headers, row.rowNum) || data.ref;
    const cell    = sheet.getRange(row.rowNum, row.photosCol);
    const current = String(cell.getValue() || '').trim();
    const existing = current ? current.split(',').map(s => s.trim()).filter(Boolean) : [];
    const sameSet = existing.length === data.order.length &&
      existing.slice().sort().join('\u0000') === data.order.slice().sort().join('\u0000');
    if (!sameSet) {
      return jsonResponse({ status: 'error', message: 'Photo list changed — please reopen and try again' });
    }
    const next = data.order.join(', ');
    cell.setValue(next);
    appendHistory('reorderPhotos', id, data.tree);
    return jsonResponse({ status: 'ok', photos: next, id: id });
  } finally {
    lock.releaseLock();
  }
}

// ── Edit an existing tree ─────────────────────────────────────────────────────
// Updates the editable fields of a tree row identified by Ref or OldRef.
// Never touches OldRef, Latitude, Longitude, Photos, or the formula columns.
function handleEditTree(data) {
  if (!data.ref && !hasLatLng(data.lat, data.lng)) {
    return jsonResponse({ status: 'error', message: 'Missing ref' });
  }
  const ss    = SpreadsheetApp.openById(sheetId());
  const sheet = ss.getSheetByName(TREES_SHEET);
  if (!sheet) return jsonResponse({ status: 'error', message: 'Sheet "' + TREES_SHEET + '" not found' });
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const row = findTreeRow(sheet, data.ref, data.lat, data.lng);
  if (row && row.error) return jsonResponse({ status: 'error', message: row.error });
  if (!row) return jsonResponse({ status: 'error', message: 'Tree not found: ' + data.ref });
  // Migrates this tree onto the permanent-ID scheme the first time it's
  // edited, if it isn't on it already.
  const id = ensureTreeId(sheet, headers, row.rowNum) || data.ref;
  const set = (colName, value) => {
    const i = headers.indexOf(colName);
    if (i >= 0 && value !== undefined) sheet.getRange(row.rowNum, i + 1).setValue(value || '');
  };
  set('Scientific name',   data.sci);
  set('Common name',       data.common);
  set('Short name',        data.short_name);
  set('Other names',       data.other_names);
  set('Tags',              data.tags);
  set('Notes',             data.notes);
  set('Year planted',      data.year_planted);
  set('Est. year planted', data.est_year_planted);
  set('Year died',         data.year_died);
  set('Form',              data.form_field);
  set('Condition',         data.condition);
  set('Spread',            data.spread);
  set('Height',            data.height);
  Object.keys(data.customFields || {}).forEach(col => set(col, data.customFields[col]));
  appendHistory('editTree', id, data.tree);
  return jsonResponse({ status: 'ok', id: id });
}

// ── Reposition a tree (update Latitude / Longitude only) ─────────────────────
function handleRepositionTree(data) {
  if ((!data.ref && !hasLatLng(data.fromLat, data.fromLng)) || data.lat === undefined || data.lng === undefined) {
    return jsonResponse({ status: 'error', message: 'Missing ref, lat, or lng' });
  }
  const lat = parseFloat(data.lat);
  const lng = parseFloat(data.lng);
  if (isNaN(lat) || isNaN(lng)) {
    return jsonResponse({ status: 'error', message: 'Invalid lat/lng' });
  }
  const ss    = SpreadsheetApp.openById(sheetId());
  const sheet = ss.getSheetByName(TREES_SHEET);
  if (!sheet) return jsonResponse({ status: 'error', message: 'Sheet "' + TREES_SHEET + '" not found' });
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  // Find the row by wherever it *was* (data.ref, or its pre-move
  // fromLat/fromLng if it has no ref yet) — never by the destination lat/lng
  // being written below, which wouldn't match anything yet.
  const row = findTreeRow(sheet, data.ref, data.fromLat, data.fromLng);
  if (row && row.error) return jsonResponse({ status: 'error', message: row.error });
  if (!row) return jsonResponse({ status: 'error', message: 'Tree not found: ' + data.ref });

  // OldRef is still a lat/lng formula, so this move changes it — and links
  // shared before permanent IDs use it. Record the OldRef from just *before*
  // the move as Prev Ref, with the permanent Ref, so resolveStaleRef() can
  // follow any old link to this tree however often it moves.
  const oldRefCol = headers.indexOf('OldRef') + 1;
  const prevRef = (oldRefCol && String(sheet.getRange(row.rowNum, oldRefCol).getValue() || '').trim()) || data.ref || '';

  // Migrates this tree onto the permanent-ID scheme the first time it's
  // touched, if it isn't on it already. Once a row has a Ref, moving it
  // is just a lat/lng update — the Ref (and every link built from it) is
  // unaffected by a move, so there's nothing legacy to bridge here. A
  // tree without one yet still resolves correctly for anyone revisiting
  // an old OldRef-based link: resolveStaleRef walks History's Prev Ref
  // chain, and the fresh row appendHistory logs below are enough for
  // that walk to land on this tree's current Ref, even without rewriting
  // any earlier History rows in place.
  const id = ensureTreeId(sheet, headers, row.rowNum);

  const set = (colName, value) => {
    const i = headers.indexOf(colName);
    if (i >= 0) sheet.getRange(row.rowNum, i + 1).setValue(value);
  };
  set('Latitude',  lat);
  set('Longitude', lng);

  appendHistory('repositionTree', id, data.tree, undefined, prevRef);
  return jsonResponse({ status: 'ok', id: id });
}

// ── Delete a tree and its repo-hosted photos ──────────────────────────────────
// Deletes each photo stored in the GitHub repo, then removes the row.
// External photo URLs (Google Photos, etc.) are left at their origin — only
// their reference in the sheet disappears along with the row.
function handleDeleteTree(data) {
  if (!data.ref && !hasLatLng(data.lat, data.lng)) return jsonResponse({ status: 'error', message: 'Missing ref' });
  const ss    = SpreadsheetApp.openById(sheetId());
  const sheet = ss.getSheetByName(TREES_SHEET);
  if (!sheet) return jsonResponse({ status: 'error', message: 'Sheet "' + TREES_SHEET + '" not found' });
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const row = findTreeRow(sheet, data.ref, data.lat, data.lng);
    if (row && row.error) return jsonResponse({ status: 'error', message: row.error });
    if (!row) return jsonResponse({ status: 'error', message: 'Tree not found: ' + data.ref });
    // Use the existing Ref if this row already has one (no point minting
    // a fresh one for a row about to be deleted) — just the GPS OldRef if not.
    const idCol = row.headers.indexOf('Ref') + 1;
    const id = (idCol && String(sheet.getRange(row.rowNum, idCol).getValue() || '').trim()) || data.ref;
    // Delete each repo-hosted photo from GitHub — unless another tree's row
    // still references that same path (see photoPathUsedElsewhere above).
    const photosCell = String(sheet.getRange(row.rowNum, row.photosCol).getValue() || '').trim();
    const repoPaths  = photosCell
      .split(',').map(s => s.trim())
      .filter(p => p && p.indexOf('..') === -1 && p.indexOf(PHOTOS_DIR + '/') === 0)
      .filter(p => !photoPathUsedElsewhere(sheet, p, row.rowNum));
    const repo  = githubRepo();
    const token = githubToken();
    if (repo && token && repoPaths.length) {
      const ghHeaders = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
      for (const path of repoPaths) {
        const apiUrl = 'https://api.github.com/repos/' + repo + '/contents/' + path;
        const getResp = UrlFetchApp.fetch(apiUrl, { method: 'get', headers: ghHeaders, muteHttpExceptions: true });
        if (getResp.getResponseCode() === 200) {
          const sha = JSON.parse(getResp.getContentText()).sha;
          UrlFetchApp.fetch(apiUrl, {
            method: 'delete', contentType: 'application/json', headers: ghHeaders,
            payload: JSON.stringify({ message: 'Delete photo ' + path + ' via park-treemap', sha, branch: GITHUB_BRANCH }),
            muteHttpExceptions: true
          });
        }
      }
    }
    // Delete the tree row.
    sheet.deleteRow(row.rowNum);
    appendHistory('deleteTree', id, data.tree);
    return jsonResponse({ status: 'ok' });
  } finally {
    lock.releaseLock();
  }
}

// ── Save admin config (colour overrides, etc.) ────────────────────────────────
// Writes admin-config.json to the GitHub repo. Creates the file on first save;
// updates it (using the current SHA) on subsequent saves.
function handleSaveAdminConfig(data) {
  if (!data.config || typeof data.config !== 'object') {
    return jsonResponse({ status: 'error', message: 'Missing or invalid config' });
  }
  // Sanitise genusHues: keys must be non-empty strings, values integers 0–359.
  const genusHues = {};
  if (data.config.genusHues && typeof data.config.genusHues === 'object') {
    for (const genus in data.config.genusHues) {
      const hue = data.config.genusHues[genus];
      if (typeof genus === 'string' && genus.length &&
          typeof hue === 'number' && hue === Math.floor(hue) && hue >= 0 && hue < 360) {
        genusHues[genus] = hue;
      }
    }
  }
  const repo  = githubRepo();
  const token = githubToken();
  if (!repo || !token) {
    return jsonResponse({ status: 'error', message: 'GITHUB_REPO and/or GITHUB_TOKEN not set' });
  }
  const jsonStr = JSON.stringify({ version: 1, genusHues: genusHues }, null, 2);
  const content = Utilities.base64Encode(Utilities.newBlob(jsonStr, 'UTF-8').getBytes());
  const apiUrl  = 'https://api.github.com/repos/' + repo + '/contents/admin-config.json';
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
  // GET current file SHA (needed to update an existing file; omitted for new file).
  const getResp = UrlFetchApp.fetch(apiUrl, { method: 'get', headers: headers, muteHttpExceptions: true });
  const getCode = getResp.getResponseCode();
  if (getCode !== 200 && getCode !== 404) {
    Logger.log('GitHub GET failed (' + getCode + '): ' + getResp.getContentText());
    return jsonResponse({ status: 'error', code: getCode, message: 'GitHub GET failed' });
  }
  const putBody = {
    message: 'Update admin config via park-treemap',
    content: content,
    branch:  GITHUB_BRANCH
  };
  if (getCode === 200) putBody.sha = JSON.parse(getResp.getContentText()).sha;
  const putResp = UrlFetchApp.fetch(apiUrl, {
    method:          'put',
    contentType:     'application/json',
    headers:         headers,
    payload:         JSON.stringify(putBody),
    muteHttpExceptions: true
  });
  const putCode = putResp.getResponseCode();
  if (putCode < 200 || putCode >= 300) {
    Logger.log('GitHub PUT failed (' + putCode + '): ' + putResp.getContentText());
    return jsonResponse({ status: 'error', code: putCode, message: 'GitHub PUT failed' });
  }
  return jsonResponse({ status: 'ok' });
}
