function onOpen() {
  SpreadsheetApp.getUi().createMenu('Storybox').addItem('Setup', 'setup').addToUi();
}

function setup() {
  if (SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB.SETTINGS)) requireTeacher_();
  else if (activeEmail_() !== normEmail_(Session.getEffectiveUser().getEmail())) throw new Error('Teachers only.');

  ensureTabs_();
  ensureTrigger_();

  var rootId = setting_('root_folder_id');
  if (!rootId) return report_('Tabs are ready. Paste your Storybox folder ID into Settings > root_folder_id, add students to Roster, then run Setup again.');

  var students = childFolder_(DriveApp.getFolderById(rootId), 'Students');
  var roster = rows_(TAB.ROSTER).filter(function (r) { return normEmail_(r.email); });
  var done = 0;
  var problems = [];
  var claimed = {};
  roster.forEach(function (r) { if (r.folder_id) claimed[r.folder_id] = normEmail_(r.email); });

  roster.forEach(function (r) {
    var email = normEmail_(r.email);
    try {
      var name = studentName_(r);
      if (!name) throw new Error('missing first_name or last_initial');
      var folder = r.folder_id ? DriveApp.getFolderById(r.folder_id) : childFolder_(students, name);
      var owner = claimed[folder.getId()];
      // Two students must never end up in one folder, or they would see each other's work.
      if (owner && owner !== email) throw new Error('folder "' + name + '" already belongs to another row; make the names different');
      claimed[folder.getId()] = email;
      setCell_(TAB.ROSTER, r._row, 'folder_id', folder.getId());
      setCell_(TAB.ROSTER, r._row, 'flats_folder_id', childFolder_(folder, 'Flats').getId());
      setCell_(TAB.ROSTER, r._row, 'plan_doc_id', ensurePlanDoc_(r.plan_doc_id, folder, name));
      shareAsViewer_(folder, email);
      done++;
    } catch (e) {
      problems.push('Roster row ' + r._row + ': ' + e.message);
    }
  });

  report_('Set up ' + done + ' of ' + roster.length + ' students.' + (problems.length ? '\n\n' + problems.join('\n') : ''));
}

function ensureTabs_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(HEADERS).forEach(function (name) {
    var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]]).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  });

  var settings = ss.getSheetByName(TAB.SETTINGS);
  // Plain text, so "1/6, 1/2, 5/6" is never turned into a date.
  settings.getRange('B:B').setNumberFormat('@');
  var have = rows_(TAB.SETTINGS).map(function (r) { return r.key; });
  SETTINGS_DEFAULTS.forEach(function (row) {
    if (have.indexOf(row[0]) === -1) settings.appendRow(row);
  });

  ss.getSheetByName(TAB.PLANS).hideSheet();
  var blank = ss.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0) ss.deleteSheet(blank);
}

function ensureTrigger_() {
  var exists = ScriptApp.getProjectTriggers().some(function (t) {
    return t.getHandlerFunction() === 'rebuildDirtyPlans';
  });
  if (!exists) ScriptApp.newTrigger('rebuildDirtyPlans').timeBased().everyMinutes(5).create();
}

function studentName_(r) {
  var first = String(r.first_name || '').trim();
  var last = String(r.last_initial || '').trim().replace(/\.$/, '');
  return first && last ? first + ' ' + last : '';
}

function childFolder_(parent, name) {
  var found = parent.getFoldersByName(name);
  return found.hasNext() ? found.next() : parent.createFolder(name);
}

function ensurePlanDoc_(docId, folder, name) {
  if (docId) return docId;
  var title = name + ' - Story Plan';
  var found = folder.getFilesByName(title);
  if (found.hasNext()) return found.next().getId();
  var doc = DocumentApp.create(title);
  DriveApp.getFileById(doc.getId()).moveTo(folder);
  return doc.getId();
}

/** Never downgrades: anyone who already has access is left alone. */
function shareAsViewer_(folder, email) {
  if (email === normEmail_(Session.getEffectiveUser().getEmail())) return;
  if (folder.getAccess(email) === DriveApp.Permission.NONE) folder.addViewer(email);
}

function report_(message) {
  console.log(message);
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch (e) {
    // Run from the script editor: there is no UI, the log is enough.
  }
}
