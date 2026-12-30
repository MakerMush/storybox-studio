function isTeacher_() {
  try {
    requireTeacher_();
    return true;
  } catch (e) {
    return false;
  }
}

/** Everything the Teacher view shows. */
function getTeacher() {
  requireTeacher_();
  var stamp = settingsStamp_();
  var tz = Session.getScriptTimeZone();
  function when(d) { return d instanceof Date ? Utilities.formatDate(d, tz, 'EEE h:mm a') : ''; }
  var props = PropertiesService.getScriptProperties().getProperties();

  var students = rows_(TAB.ROSTER).filter(function (r) { return normEmail_(r.email); }).map(function (r) {
    var email = normEmail_(r.email);
    var meta = JSON.parse(props['flats:' + email] || '{}');
    var ready = String(r.svgs_ready || '').split(', ').filter(String);
    var s = {
      name: studentName_(r) || email,
      lastSeen: when(r.last_seen),
      planPct: Number(r.plan_pct) || 0,
      saved: String(r.flats_saved || '').split(', ').filter(String),
      ready: ready,
      savedAt: when(meta.at ? new Date(meta.at) : null),
      at: meta.at || 0,
      outdated: ready.length > 0 && meta.stamp !== stamp,
      folderUrl: r.folder_id ? 'https://drive.google.com/drive/folders/' + r.folder_id : '',
      docUrl: r.plan_doc_id ? 'https://docs.google.com/document/d/' + r.plan_doc_id + '/edit' : '',
      files: [],
      problem: ''
    };
    if (ready.length) {
      try {
        var folder = flatsFolder_(r);
        ready.forEach(function (flat) {
          var found = folder.getFilesByName(studentName_(r) + ' - ' + flat + '.svg');
          if (!found.hasNext()) { s.problem = 'Missing file: ' + flat; return; }
          var id = found.next().getId();
          s.files.push({ flat: flat, url: 'https://drive.google.com/file/d/' + id + '/view', download: 'https://drive.google.com/uc?export=download&id=' + id });
        });
      } catch (e) {
        s.problem = 'Could not open the Flats folder.';
      }
    }
    return s;
  });

  var values = {};
  rows_(TAB.SETTINGS).forEach(function (r) { values[r.key] = String(r.value); });
  return {
    students: students,
    settings: SETTINGS_DEFAULTS.map(function (d) {
      return { key: d[0], value: values[d[0]] == null ? d[1] : values[d[0]], note: d[2] };
    })
  };
}

/** changes: {key: string}. All values are checked before any is written. */
function saveSettings(changes) {
  requireTeacher_();
  changes = changes || {};
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var merged = {};
    var have = {};
    rows_(TAB.SETTINGS).forEach(function (r) { have[r.key] = r._row; merged[r.key] = String(r.value).trim(); });
    var keys = SETTINGS_DEFAULTS.map(function (d) { return d[0]; }).filter(function (k) {
      return changes.hasOwnProperty(k) && String(changes[k]).trim() !== (merged[k] || '');
    });
    keys.forEach(function (k) { merged[k] = String(changes[k]).trim(); });
    keys.forEach(function (k) { merged[k] = checkSetting_(k, merged[k], merged); });
    if (keys.indexOf('box_inner_in') > -1 || keys.indexOf('wall_tab_height_in') > -1 || keys.indexOf('tab_height_in') > -1) {
      if (Number(merged.wall_tab_height_in) + Number(merged.tab_height_in) > Number(merged.box_inner_in)) {
        throw new Error('The wall notch plus the tab height is taller than the box.');
      }
    }

    var sheet = sheet_(TAB.SETTINGS);
    var col = HEADERS.Settings.indexOf('value') + 1;
    keys.forEach(function (k) {
      if (!have[k]) {
        sheet.appendRow([k, '', '']);
        have[k] = sheet.getLastRow();
      }
      sheet.getRange(have[k], col).setNumberFormat('@').setValue(merged[k]);
    });
    SpreadsheetApp.flush();
    if (keys.length) log_(activeEmail_(), 'settings', keys.join(', '));
  } finally {
    lock.releaseLock();
  }
  return getTeacher();
}

/** Returns the value to store, or throws a message the teacher can act on. */
function checkSetting_(key, value, all) {
  function bad(why) { throw new Error(key + ': ' + why); }
  function number(text) {
    var m = String(text).trim().match(/^(\d*\.?\d+)(?:\s*\/\s*(\d*\.?\d+))?$/);
    return m ? Number(m[1]) / (m[2] ? Number(m[2]) : 1) : NaN;
  }
  function between(lo, hi) {
    var n = number(value);
    if (!(n >= lo && n <= hi) || value.indexOf('/') > -1) bad('use a number from ' + lo + ' to ' + hi + '.');
    return value;
  }
  function three(hi) {
    var n = value.split(',').map(number);
    if (n.length !== 3 || !(n[0] > 0 && n[1] > n[0] && n[2] > n[1] && n[2] < hi)) bad('use three increasing values below ' + hi + ', separated by commas.');
    return value;
  }
  switch (key) {
    case 'box_inner_in': return between(6, 48);
    case 'ply_thickness_in': return between(0.05, 0.5);
    case 'kerf_in': return between(0.001, 0.05);
    case 'finger_width_in': return between(0.25, 3);
    case 'finger_depth_in': return value === '' ? '' : between(0.05, 1);
    case 'tab_height_in': return between(0.1, 3);
    case 'wall_tab_height_in': return between(1, 47);
    case 'min_part_width_in': return between(0.05, 2);
    case 'station_depths_in': return three(Number(all.box_inner_in) || 18);
    case 'floor_slot_positions': return three(1);
    case 'teacher_emails':
      var list = value.split(',').map(normEmail_).filter(String);
      if (!list.length || list.some(function (e) { return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); })) bad('use email addresses separated by commas.');
      return list.join(', ');
    case 'root_folder_id':
      var id = (value.match(/folders\/([\w-]+)/) || [0, value])[1];
      try { DriveApp.getFolderById(id).getName(); } catch (e) { bad('that folder could not be opened.'); }
      return id;
    default:
      return value.slice(0, 200);
  }
}
