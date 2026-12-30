/**
 * Fetches one calendar link and hands it straight back, as browsers can't read these links themselves.
 * Nothing is kept or logged: not the link, not the events. Only known calendar addresses are opened.
 */
const CALENDAR_DAILY_LIMIT = 4000;
const CALENDAR_LINKS = [
  /^https:\/\/calendar\.google\.com\/calendar\/ical\/[^\s?#\\]+\.ics$/,
  /^https:\/\/outlook\.(?:live|office|office365)\.com\/owa\/+calendar\/[^\s?#\\]+\.ics$/i,
  /^https:\/\/p\d{1,3}-(?:caldav|calendars?)\.icloud\.com\/published\/2\/[\w-]+$/,
];
const isCalendarLink = (u) => typeof u === 'string' && u.length < 1500 && u.indexOf('/..') < 0 && CALENDAR_LINKS.some((r) => r.test(u));

function calendar(data) {
  let url = data.url;
  if (!isCalendarLink(url)) return { ok: false, why: 'address' };
  if (!underLimit('calendar', CALENDAR_DAILY_LIMIT)) return { ok: false, why: 'busy' };
  // Errors are not logged, because Google puts the address in them.
  try {
    for (let hop = 0; hop < 3; hop++) {
      const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: false }), code = res.getResponseCode();
      if (code >= 300 && code < 400) {
        const h = res.getHeaders(), next = h.Location || h.location;
        if (!isCalendarLink(next)) return { ok: false, why: 'gone' };
        url = next;
        continue;
      }
      if (code !== 200) return { ok: false, why: code === 429 || code >= 500 ? 'busy' : 'gone' };
      const text = res.getContentText('UTF-8');
      if (!/^\uFEFF?\s*BEGIN:VCALENDAR/i.test(text)) return { ok: false, why: 'gone' };
      const lean = trimCalendar(text, url, Date.now());
      return lean.length > 4000000 ? { ok: false, why: 'large' } : { ok: true, ics: lean };
    }
  } catch (err) { return { ok: false, why: 'busy' }; }
  return { ok: false, why: 'gone' };
}

/** Leaves out what the app has no use for: old events, descriptions, attachments and other people's names. */
function trimCalendar(text, url, now) {
  const stamp = (t) => new Date(t).toISOString().slice(0, 10).replace(/-/g, '');
  const from = stamp(now - 3 * 86400000), to = stamp(now + 34 * 86400000);
  const m = url.match(/\/ical\/([^/]+)\//), me = m ? decodeURIComponent(m[1]).toLowerCase() : '';
  const out = [];
  let event = null, inner = 0;
  text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/).forEach((line) => {
    if (line === 'BEGIN:VEVENT') { event = [line]; inner = 0; return; }
    if (!event) { if (line) out.push(line); return; }
    if (/^BEGIN:/.test(line)) { inner++; return; }
    if (/^END:/.test(line) && line !== 'END:VEVENT') { inner--; return; }
    if (inner > 0) return;
    if (line !== 'END:VEVENT') {
      if (/^ATTENDEE/.test(line)) { if (me && line.toLowerCase().slice(-me.length - 7) === 'mailto:' + me) event.push(line); return; }
      if (/^(UID|SUMMARY|LOCATION|STATUS|TRANSP|DTSTART|DTEND|DURATION|RRULE|RDATE|EXDATE|EXRULE|RECURRENCE-ID|X-MICROSOFT-CDO-BUSYSTATUS)[;:]/.test(line)) event.push(line);
      return;
    }
    event.push(line);
    const day = (name) => { const l = event.filter((x) => x.indexOf(name) === 0)[0], d = l && l.match(/:(\d{8})/); return d ? d[1] : ''; };
    const rule = event.filter((x) => /^RRULE/.test(x))[0], until = rule && rule.match(/UNTIL=(\d{8})/), start = day('DTSTART');
    const repeats = event.some((x) => /^(RRULE|RDATE|RECURRENCE-ID)/.test(x)), long = event.some((x) => /^DURATION/.test(x));
    const past = repeats ? until && until[1] < from && !event.some((x) => /^RDATE/.test(x)) : !long && (day('DTEND') || start) < from;
    if (!past && (repeats || start <= to)) out.push.apply(out, event);
    event = null;
  });
  return out.join('\r\n');
}
