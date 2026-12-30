function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('Storybox Studio')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

function activeEmail_() {
  return normEmail_(Session.getActiveUser().getEmail());
}

/** Roster row for the signed-in user, or null. The client never supplies identity. */
function findStudent_() {
  var email = activeEmail_();
  if (!email) return null;
  return rows_(TAB.ROSTER).filter(function (r) { return normEmail_(r.email) === email; })[0] || null;
}

function requireStudent_() {
  var student = findStudent_();
  if (!student) throw new Error('You are not on the Storybox roster. Find Mush.');
  return student;
}

/** Menu functions are reachable from the browser, so they must check the caller. */
function requireTeacher_() {
  var email = activeEmail_();
  if (email && email === normEmail_(Session.getEffectiveUser().getEmail())) return;
  var teachers = setting_('teacher_emails').split(',').map(normEmail_);
  if (!email || teachers.indexOf(email) === -1) throw new Error('Teachers only.');
}

function log_(email, action, detail) {
  sheet_(TAB.LOG).appendRow([new Date(), email, action, detail || '']);
}
