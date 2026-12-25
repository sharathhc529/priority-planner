/**
 * Receives feedback and guest names from the app and emails them to the owner, each kind in one Gmail thread, with a third for blocked spam.
 * News.gs finds headlines. Runs as the owner, with permission only to send email and to read public web pages. See SETUP.md.
 */
const OWNER = 'YOUR_EMAIL';
const MIN = 60000, HOUR = 60 * MIN;
// More than "burst" in 10 minutes looks like spam: that form stops for 24 hours. So does one email that keeps trying.
const BLOCK = 24 * HOUR;
const LIMITS = { feedback: { burst: 8, day: 40, same: 5 }, guest: { burst: 8, day: 40, same: 3 } };
const EMAIL = /^[^@<>,;:"()\s]+@[^@<>,;:"()\s]+\.[^@<>,;:"()\s]+$/;

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents || '').slice(0, 10000));
    if (data.kind === 'news') return ContentService.createTextOutput(JSON.stringify(news(data))).setMimeType(ContentService.MimeType.JSON);
    // "website" is hidden from people. Only bots fill it in.
    if (data.website) return answer(true);
    const kind = data.kind === 'guest' ? 'guest' : 'feedback';
    // Checked first, so a flood costs almost nothing.
    if (CacheService.getScriptCache().get('stop-' + kind)) return answer(false, 'busy');
    const line = (v, max) => clean(v, max).replace(/\s+/g, ' ');
    const from = EMAIL.test(clean(data.email, 120)) ? clean(data.email, 120) : '';
    const name = line(data.name, 80), message = clean(data.message, 2000);
    if (kind === 'guest' ? !name || !from : !message) return answer(false, 'empty');
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const store = PropertiesService.getScriptProperties();
      const seen = kind[0] + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, from.toLowerCase())).slice(0, 16);
      const was = JSON.parse(from && store.getProperty(seen) || '{}');
      if (was.until > Date.now()) return answer(false, 'busy');
      if (from) {
        const times = (was.times || []).filter((t) => t > Date.now() - BLOCK).concat(Date.now());
        // This email alone is blocked. Everyone else can carry on.
        const until = times.length > LIMITS[kind].same ? Date.now() + BLOCK : 0;
        store.setProperty(seen, JSON.stringify({ times: until ? [] : times, until: until, noted: was.noted }));
        if (until) { alarm(kind, 'One email kept trying: ' + times.length + ' times in 24 hours. Only that email is blocked.', until, times.map((t) => [t, from])); return answer(false, 'busy'); }
      }
      if (!allowed(kind, from)) return answer(false, 'busy');
      if (kind === 'feedback') send('feedback', [message, '', '--', name || 'No name given', from || 'No email given', 'Version ' + (line(data.version, 20) || '?'), line(data.device, 40)].join('\n'), from);
      // The same email is only noted once.
      else if (!was.noted) {
        const place = [line(data.city, 80), line(data.country, 80)].filter(String).join(', ');
        send('guest', ['New guest: ' + name, from, place || 'City not shared'].join('\n'), from);
        store.setProperty(seen, JSON.stringify({ times: [Date.now()], until: 0, noted: 1 }));
      }
    } finally { lock.releaseLock(); }
    return answer(true);
  } catch (err) {
    console.error(err);
    return answer(false, 'failed');
  }
}

/** Counts every attempt, repeats included, and closes that kind when there are too many. */
function allowed(kind, from) {
  const store = PropertiesService.getScriptProperties(), max = LIMITS[kind], now = Date.now();
  const day = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  let s = JSON.parse(store.getProperty('guard-' + kind) || '{}');
  if (s.day !== day) s = { day: day, n: 0, times: (s.times || []), until: s.until || 0 };
  if (s.until > now) { rest(kind, s.until - now); return false; }
  s.times = s.times.filter((t) => t[0] > now - 10 * MIN).concat([[now, from]]);
  const tries = s.times;
  s.n++;
  let why = '';
  if (s.times.length > max.burst) { s.until = now + BLOCK; s.times = []; why = 'more than ' + max.burst + ' attempts in 10 minutes'; }
  else if (s.n > max.day) { s.until = now + BLOCK; why = 'more than ' + max.day + ' attempts today'; }
  store.setProperty('guard-' + kind, JSON.stringify(s));
  if (!why) return true;
  rest(kind, s.until - now);
  alarm(kind, 'Too many attempts: ' + why + '. The whole ' + kind + ' form is blocked.', s.until, tries);
  return false;
}
/** Tells the owner who was blocked, always in the same thread. */
function alarm(kind, what, until, tries) {
  const time = (t) => Utilities.formatDate(new Date(t), 'Asia/Kolkata', 'd MMM, HH:mm:ss'), by = {};
  tries.forEach((t) => { const k = t[1] || 'No email given'; (by[k] = by[k] || []).push(t[0]); });
  send('alarm', [what, '', 'Form: ' + kind, 'Blocked until: ' + time(until), '', 'Who tried:']
    .concat(Object.keys(by).map((k) => '- ' + k + ', ' + by[k].length + (by[k].length > 1 ? ' times, last at ' : ' time, at ') + time(by[k][by[k].length - 1])))
    .concat(['', 'Emails are as typed, so they may be fake. Your tasks are not affected.']).join('\n'), '');
}
function rest(kind, ms) { CacheService.getScriptCache().put('stop-' + kind, '1', Math.max(1, Math.min(21600, Math.floor(ms / 1000)))); }

function send(kind, body, from) {
  const store = PropertiesService.getScriptProperties();
  const key = { guest: 'guestThread', alarm: 'alarmThread' }[kind] || 'thread', thread = store.getProperty(key);
  const post = (threadId) => {
    const lines = [
      'To: ' + OWNER,
      'Subject: ' + (threadId ? 'Re: ' : '') + ({ guest: 'Priority Planner guests', alarm: 'Priority Planner security' }[kind] || 'Priority Planner feedback'),
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
    ];
    if (from) lines.push('Reply-To: ' + from);
    const raw = lines.join('\r\n') + '\r\n\r\n' + Utilities.base64Encode(body, Utilities.Charset.UTF_8).replace(/.{76}/g, '$&\r\n');
    const mail = { raw: Utilities.base64EncodeWebSafe(raw, Utilities.Charset.UTF_8) };
    if (threadId) mail.threadId = threadId;
    return Gmail.Users.Messages.send(mail, 'me');
  };
  let sent;
  // If the thread was deleted, a new one begins.
  try { sent = post(thread); } catch (err) { if (!thread) throw err; sent = post(null); }
  store.setProperty(key, sent.threadId);
}

/** For news lookups. */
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
function start() { UrlFetchApp.fetch('https://news.google.com/rss'); send('feedback', 'Feedback from the app will arrive in this thread.', ''); }
