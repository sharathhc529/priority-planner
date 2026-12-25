/**
 * Receives feedback from the app and emails it to the owner, always in one Gmail thread.
 * News.gs finds headlines. Runs as the owner, with permission only to send email and to read public web pages. See SETUP.md.
 */
const OWNER = 'YOUR_EMAIL';
const SUBJECT = 'Priority Planner feedback';
const DAILY_LIMIT = 40;

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents || '').slice(0, 10000));
    if (data.kind === 'news') return ContentService.createTextOutput(JSON.stringify(news(data))).setMimeType(ContentService.MimeType.JSON);
    // "website" is hidden from people. Only bots fill it in.
    if (data.website) return answer(true);
    const message = clean(data.message, 2000);
    if (!message) return answer(false, 'empty');
    const from = clean(data.email, 120).replace(/\s/g, '');
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      if (!underLimit('count', DAILY_LIMIT)) return answer(false, 'busy');
      send(message, clean(data.name, 80).replace(/\n/g, ' '), /^[^@<>,;:"()]+@[^@<>,;:"()]+\.[^@<>,;:"()]+$/.test(from) ? from : '', clean(data.version, 20).replace(/\n/g, ' '), clean(data.device, 40).replace(/\n/g, ' '));
    } finally { lock.releaseLock(); }
    return answer(true);
  } catch (err) {
    console.error(err);
    return answer(false, 'failed');
  }
}

function send(message, name, from, version, device) {
  const store = PropertiesService.getScriptProperties();
  const thread = store.getProperty('thread');
  const post = (threadId) => {
    const lines = [
      'To: ' + OWNER,
      'Subject: ' + (threadId ? 'Re: ' : '') + SUBJECT,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
    ];
    if (from) lines.push('Reply-To: ' + from);
    const body = message + '\n\n--\n' + [name || 'No name given', from || 'No email given', 'Version ' + (version || '?'), device].filter(String).join('\n');
    const raw = lines.join('\r\n') + '\r\n\r\n' + Utilities.base64Encode(body, Utilities.Charset.UTF_8).replace(/.{76}/g, '$&\r\n');
    const mail = { raw: Utilities.base64EncodeWebSafe(raw, Utilities.Charset.UTF_8) };
    if (threadId) mail.threadId = threadId;
    return Gmail.Users.Messages.send(mail, 'me');
  };
  let sent;
  // If the thread was deleted, a new one begins.
  try { sent = post(thread); } catch (err) { if (!thread) throw err; sent = post(null); }
  store.setProperty('thread', sent.threadId);
}

function underLimit(name, limit) {
  const store = PropertiesService.getScriptProperties();
  const today = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  const parts = (store.getProperty(name) || '').split(' ');
  const n = parts[0] === today ? Number(parts[1]) : 0;
  if (n >= limit) return false;
  store.setProperty(name, today + ' ' + (n + 1));
  return true;
}
function clean(v, max) { return String(v == null ? '' : v).replace(/\r/g, '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max); }
function answer(ok, why) { return ContentService.createTextOutput(JSON.stringify({ ok: ok, why: why || '' })).setMimeType(ContentService.MimeType.JSON); }

/** Run this once from the editor to give permission. It sends a first message. */
function start() { UrlFetchApp.fetch('https://news.google.com/rss'); send('Feedback from the app will arrive in this thread.', 'Priority Planner', '', '', ''); }
