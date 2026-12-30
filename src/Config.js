var TAB = { ROSTER: 'Roster', SETTINGS: 'Settings', LOG: 'Log', PLANS: 'Plans' };

var HEADERS = {
  Roster: ['email', 'first_name', 'last_initial', 'folder_id', 'plan_doc_id', 'flats_folder_id', 'last_seen', 'plan_pct', 'flats_saved', 'svgs_ready'],
  Settings: ['key', 'value', 'note'],
  Log: ['timestamp', 'email', 'action', 'detail'],
  Plans: ['email', 'json', 'seq', 'updated_at', 'dirty', 'doc_updated_at']
};

var SETTINGS_DEFAULTS = [
  ['root_folder_id', '', 'Storybox Drive folder ID'],
  ['teacher_emails', 'mushhughes@cannonschool.org', 'comma list'],
  ['box_inner_in', '18', ''],
  ['ply_thickness_in', '0.18', 'replace with the caliper measurement'],
  ['kerf_in', '0.008', 'replace with the coupon result'],
  ['station_depths_in', '4, 9, 14', 'placeholders'],
  ['floor_slot_positions', '1/6, 1/2, 5/6', 'of width'],
  ['finger_width_in', '1.0', ''],
  ['finger_depth_in', '', 'blank = ply thickness + 0.02'],
  ['tab_height_in', '0.75', ''],
  ['wall_tab_height_in', '15', 'measure from demo box: inches from the floor to the bottom of the wall notch'],
  ['min_part_width_in', '0.25', 'update after a test cut'],
  ['today_beat', 'Mon: What moment?', 'shown on Home']
];

function sheet_(name) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet) throw new Error('Missing tab ' + name + '. Run Storybox > Setup.');
  return sheet;
}

/** Data rows as objects keyed by header, each with its sheet row number. */
function rows_(name) {
  var values = sheet_(name).getDataRange().getValues();
  var head = values.shift();
  return values.map(function (v, i) {
    var o = { _row: i + 2 };
    head.forEach(function (h, c) { o[h] = v[c]; });
    return o;
  });
}

function setCell_(name, row, header, value) {
  sheet_(name).getRange(row, HEADERS[name].indexOf(header) + 1).setValue(value);
}

function setting_(key) {
  var hit = rows_(TAB.SETTINGS).filter(function (r) { return r.key === key; })[0];
  return hit ? String(hit.value).trim() : '';
}

function normEmail_(email) {
  return String(email || '').trim().toLowerCase();
}
