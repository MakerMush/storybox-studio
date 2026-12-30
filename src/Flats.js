var FLAT_NAMES = ['Close', 'Medium', 'Far'];
var FLAT_SETTINGS = ['box_inner_in', 'ply_thickness_in', 'kerf_in', 'floor_slot_positions', 'finger_width_in', 'finger_depth_in', 'tab_height_in', 'wall_tab_height_in', 'min_part_width_in', 'station_depths_in'];

function flatsFolder_(student) {
  if (!student.flats_folder_id) throw new Error('You do not have a Flats folder yet. Tell Mush to run Setup.');
  return DriveApp.getFolderById(student.flats_folder_id);
}

function getFlats() {
  var student = requireStudent_();
  var found = flatsFolder_(student).getFilesByName('flats.json');
  var settings = {};
  var all = rows_(TAB.SETTINGS);
  all.forEach(function (r) {
    if (FLAT_SETTINGS.indexOf(r.key) !== -1) settings[r.key] = String(r.value).trim();
  });
  return { json: found.hasNext() ? found.next().getBlob().getDataAsString() : '', settings: settings };
}

/**
 * json: the designer state. svgs: {Close, Medium, Far}, each a cut file or null.
 * A null removes the old cut file (to Drive trash) so a stale design never gets cut.
 */
function saveFlats(json, svgs) {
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

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var folder = flatsFolder_(student);
    writeFile_(folder, 'flats.json', json, 'application/json');
    FLAT_NAMES.forEach(function (n) {
      writeFile_(folder, name + ' - ' + n + '.svg', svgs[n] || null, 'image/svg+xml');
    });
    setCell_(TAB.ROSTER, student._row, 'flats_saved', saved.join(', '));
    setCell_(TAB.ROSTER, student._row, 'svgs_ready', ready.join(', '));
  } finally {
    lock.releaseLock();
  }
  log_(email, 'save flat', saved.join(', '));
  if (ready.length) log_(email, 'export svg', ready.join(', '));
  return { saved: saved, ready: ready };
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
