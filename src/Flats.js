var FLAT_NAMES = ['Close', 'Medium', 'Far'];
var FLAT_SETTINGS = ['box_inner_in', 'ply_thickness_in', 'kerf_in', 'floor_slot_positions', 'finger_width_in', 'finger_depth_in', 'tab_height_in', 'wall_tab_height_in', 'min_part_width_in', 'station_depths_in'];

function flatsFolder_(student) {
  if (!student.flats_folder_id) throw new Error('You do not have a Flats folder yet. Tell Mush to run Setup.');
  return DriveApp.getFolderById(student.flats_folder_id);
}

function flatsMeta_(email) {
  return JSON.parse(PropertiesService.getScriptProperties().getProperty('flats:' + email) || '{}');
}

function flatSettings_() {
  var settings = {};
  rows_(TAB.SETTINGS).forEach(function (r) {
    if (FLAT_SETTINGS.indexOf(r.key) !== -1) settings[r.key] = String(r.value).trim();
  });
  return settings;
}

/** Changes whenever a setting that shapes the cut files changes. */
function settingsStamp_(settings) {
  settings = settings || flatSettings_();
  return JSON.stringify(FLAT_SETTINGS.filter(function (k) { return k !== 'station_depths_in'; })
    .map(function (k) { return settings[k] || ''; }));
}

function getFlats() {
  var student = requireStudent_();
  // Read the revision first: if a save lands in between, the tab errs towards "changed".
  var rev = flatsMeta_(normEmail_(student.email)).rev || '';
  var found = flatsFolder_(student).getFilesByName('flats.json');
  var settings = flatSettings_();
  return {
    json: found.hasNext() ? found.next().getBlob().getDataAsString() : '',
    settings: settings,
    stamp: settingsStamp_(settings),
    rev: rev
  };
}

/**
 * json: the designer state. svgs: {Close, Medium, Far}, each a cut file or null.
 * A null removes the old cut file (to Drive trash) so a stale design never gets cut.
 * session, n and base work as in savePlan. stamp says which settings the cut
 * files were drawn with; old ones are sent back to be redrawn.
 */
function saveFlats(json, svgs, session, n, base, stamp) {
  var student = requireStudent_();
  var email = normEmail_(student.email);
  var name = studentName_(student);
  json = String(json);
  if (json.length > 500000) throw new Error('This design is too big to save.');
  var state = JSON.parse(json);
  svgs = svgs || {};
  FLAT_NAMES.forEach(function (n) {
    var svg = svgs[n];
    if (svg && (String(svg).indexOf('<?xml') !== 0 || svg.length > 500000)) throw new Error('Bad cut file for ' + n + '.');
  });

  var saved = FLAT_NAMES.filter(function (n, i) {
    return state.flats && state.flats[i] && state.flats[i].parts.length > 0;
  });
  var ready = FLAT_NAMES.filter(function (n) { return svgs[n]; });

  session = String(session).slice(0, 40);
  n = Number(n) || 0;
  var rev = session + ':' + n;

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var meta = flatsMeta_(email);
    if (changedElsewhere_(meta.rev || '', session, base)) return { conflict: true };
    // A slow old save arriving after a newer one from the same tab.
    if (meta.rev && meta.rev.split(':')[0] === session && Number(meta.rev.split(':')[1]) > n) return { superseded: true };
    var settings = flatSettings_();
    if (stamp !== settingsStamp_(settings)) return { settings: settings, stamp: settingsStamp_(settings) };
    var folder = flatsFolder_(student);
    writeFile_(folder, 'flats.json', json, 'application/json');
    FLAT_NAMES.forEach(function (n) {
      writeFile_(folder, name + ' - ' + n + '.svg', svgs[n] || null, 'image/svg+xml');
    });
    setCell_(TAB.ROSTER, student._row, 'flats_saved', saved.join(', '));
    setCell_(TAB.ROSTER, student._row, 'svgs_ready', ready.join(', '));
    PropertiesService.getScriptProperties().setProperty('flats:' + email, JSON.stringify({ rev: rev, stamp: stamp, at: Date.now() }));
  } finally {
    lock.releaseLock();
  }
  log_(email, 'save flat', saved.join(', '));
  if (ready.length) log_(email, 'export svg', ready.join(', '));
  return { saved: saved, ready: ready, rev: rev };
}

function writeFile_(folder, fileName, content, mime) {
  var found = folder.getFilesByName(fileName);
  var file = found.hasNext() ? found.next() : null;
  if (content === null) {
    if (file) file.setTrashed(true);
  } else if (file) {
    file.setContent(content);
  } else {
    folder.createFile(fileName, content, mime);
  }
}
