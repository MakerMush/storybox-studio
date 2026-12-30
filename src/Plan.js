var TEXT_FIELDS = ['moment', 'source', 'why', 'guest_see', 'guest_do', 'guest_feel', 'light', 'sound', 'motion'];
var CUE_FIELDS = ['trigger', 'light', 'sound', 'motion', 'duration'];

function getBoot() {
  var student = findStudent_();
  if (!student) return { ok: false, email: activeEmail_(), teacher: isTeacher_() };
  var email = normEmail_(student.email);
  setCell_(TAB.ROSTER, student._row, 'last_seen', new Date());
  log_(email, 'sign-in');

  var saved = planRow_(email);
  var plan = cleanPlan_(saved ? JSON.parse(saved.json) : {});
  return {
    ok: true,
    teacher: isTeacher_(),
    seq: saved ? String(saved.seq) : '',
    firstName: String(student.first_name),
    beat: setting_('today_beat'),
    plan: plan,
    pct: planPct_(plan),
    flatsSaved: String(student.flats_saved || ''),
    flatsReady: String(student.svgs_ready || ''),
    docCurrent: !saved || saved.dirty !== true,
    folderUrl: student.folder_id ? 'https://drive.google.com/drive/folders/' + student.folder_id : '',
    docUrl: student.plan_doc_id ? 'https://docs.google.com/document/d/' + student.plan_doc_id + '/edit' : ''
  };
}

/**
 * Saves the JSON. session + n order the saves from one open tab, so a slow old
 * save can never overwrite a newer one. base is the save this tab loaded: if
 * another tab has saved since, nothing is written and {conflict: true} returns.
 * docMode: '' | 'ifDirty' | 'force'.
 */
function savePlan(plan, session, n, docMode, base) {
  var student = requireStudent_();
  var email = normEmail_(student.email);
  var clean = cleanPlan_(plan);
  session = String(session).slice(0, 40);
  n = Number(n) || 0;

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var row = planRow_(email);
    var last = row ? String(row.seq).split(':') : [];
    var stale = last[0] === session && Number(last[1]) > n;
    var json = JSON.stringify(clean);
    var same = row && row.json === json;
    if (!same && changedElsewhere_(row ? String(row.seq) : '', session, base)) return { conflict: true };
    if (!stale && !same) {
      var values = [email, json, session + ':' + n, new Date(), true, row ? row.doc_updated_at : ''];
      if (row) sheet_(TAB.PLANS).getRange(row._row, 1, 1, values.length).setValues([values]);
      else sheet_(TAB.PLANS).appendRow(values);
      SpreadsheetApp.flush();
    }
  } finally {
    lock.releaseLock();
  }

  setCell_(TAB.ROSTER, student._row, 'plan_pct', planPct_(clean));
  var result = { pct: planPct_(clean) };
  if (docMode) result.doc = rebuildDoc_(email, docMode === 'force');
  return result;
}

/** Time trigger: catches anything a closed tab did not finish. */
function rebuildDirtyPlans() {
  rows_(TAB.PLANS).filter(function (r) { return r.dirty === true; }).forEach(function (r) {
    try {
      rebuildDoc_(normEmail_(r.email), false);
    } catch (e) {
      console.error('Doc rebuild failed, row ' + r._row + ': ' + e.message);
    }
  });
}

/** Returns 'updated', 'busy' (another rebuild is running) or 'nodoc'. */
function rebuildDoc_(email, force) {
  var student = rows_(TAB.ROSTER).filter(function (r) { return normEmail_(r.email) === email; })[0];
  if (!student || !student.plan_doc_id) return 'nodoc';

  // Only one rebuild per student at a time, without holding the lock while writing the Doc.
  var cache = CacheService.getScriptCache();
  var key = 'doc:' + email;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (cache.get(key)) return 'busy';
    cache.put(key, '1', 120);
  } finally {
    lock.releaseLock();
  }

  try {
    var row = planRow_(email);
    if (!row) return 'updated';
    if (row.dirty !== true && !force) return 'updated';
    writeDoc_(student.plan_doc_id, studentName_(student), cleanPlan_(JSON.parse(row.json)));

    var current = true;
    lock.waitLock(20000);
    try {
      var now = planRow_(email);
      current = now.json === row.json;
      if (current) setCell_(TAB.PLANS, now._row, 'dirty', false);
      setCell_(TAB.PLANS, now._row, 'doc_updated_at', new Date());
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
    log_(email, 'save plan', 'Doc updated');
    return current ? 'updated' : 'busy';
  } finally {
    cache.remove(key);
  }
}

/** True when the stored save came from another tab, after this one loaded. */
function changedElsewhere_(stored, session, base) {
  return !!stored && stored.split(':')[0] !== session && stored !== String(base || '');
}

/** Lets a tab notice, when it comes back into view, that another one has saved. */
function getVersions() {
  var email = normEmail_(requireStudent_().email);
  var row = planRow_(email);
  return { plan: row ? String(row.seq) : '', flats: flatsMeta_(email).rev || '' };
}

function planRow_(email) {
  return rows_(TAB.PLANS).filter(function (r) { return r.email === email; })[0] || null;
}

function cleanPlan_(input) {
  input = input || {};
  function text(v, max) { return String(v == null ? '' : v).slice(0, max); }
  var plan = {};
  TEXT_FIELDS.forEach(function (f) { plan[f] = text(input[f], 2000); });
  plan.beats = [0, 1, 2, 3, 4].map(function (i) { return text((input.beats || [])[i], 300); });
  plan.cues = [0, 1, 2, 3, 4, 5].map(function (i) {
    var from = (input.cues || [])[i] || {};
    var cue = {};
    CUE_FIELDS.forEach(function (f) { cue[f] = text(from[f], 200); });
    return cue;
  });
  return plan;
}

/** 13 items: the text fields, three beats and at least one cue. */
function planPct_(plan) {
  var filled = TEXT_FIELDS.filter(function (f) { return plan[f].trim(); }).length;
  filled += Math.min(3, plan.beats.filter(function (b) { return b.trim(); }).length);
  var hasCue = plan.cues.some(function (c) {
    return CUE_FIELDS.some(function (f) { return c[f].trim(); });
  });
  return Math.round(100 * (filled + (hasCue ? 1 : 0)) / (TEXT_FIELDS.length + 4));
}

function writeDoc_(docId, name, plan) {
  var doc = DocumentApp.openById(docId);
  var body = doc.getBody();
  var H = DocumentApp.ParagraphHeading;
  body.clear();
  var title = body.getParagraphs()[0];
  title.setText(name + ': Story Plan');
  title.setHeading(H.TITLE);

  function heading(t) { body.appendParagraph(t).setHeading(H.HEADING2); }
  function line(t) { body.appendParagraph(t || '(not yet)').setHeading(H.NORMAL); }
  function section(title, value) { heading(title); line(value); }

  section('My moment', plan.moment);
  section('Source', plan.source);
  section('Why it hits', plan.why);

  heading('Beats');
  var beats = plan.beats.filter(function (b) { return b.trim(); });
  if (!beats.length) line('');
  beats.forEach(function (b, i) { line((i + 1) + '. ' + b); });

  section('From 10 feet away, a guest notices', plan.guest_see);
  section('What the guest does', plan.guest_do);
  section('What the guest feels afterward', plan.guest_feel);
  section('Light', plan.light);
  section('Sound', plan.sound);
  section('Motion', plan.motion);

  heading('Cue sheet');
  var table = [['Cue', 'Trigger', 'Light', 'Sound', 'Motion', 'Duration']];
  plan.cues.forEach(function (c, i) {
    if (CUE_FIELDS.some(function (f) { return c[f].trim(); })) {
      table.push([String(i + 1)].concat(CUE_FIELDS.map(function (f) { return c[f]; })));
    }
  });
  if (table.length > 1) body.appendTable(table);
  else line('');

  doc.saveAndClose();
}
