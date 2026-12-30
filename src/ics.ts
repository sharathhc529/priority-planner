import ICAL from 'ical.js';
import type { Busy } from './busy';

type Time = InstanceType<typeof ICAL.Time>;
type Part = InstanceType<typeof ICAL.Component>;
const DAY = 86_400_000;

/** A time in a zone the file names but doesn't describe. */
function inZone(t: Time, zone: string) {
  const want = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);
  const f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const shift = (at: number) => { const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at; };
  const guess = want - shift(want);
  return want - shift(guess);
}
function ms(t: Time, zone?: string) {
  if (t.isDate) return new Date(t.year, t.month - 1, t.day).getTime();
  if (t.zone !== ICAL.Timezone.localTimezone) return t.toUnixTime() * 1000;
  if (zone) try { return inZone(t, zone); } catch { /* not a zone the browser knows, so it is read as local time */ }
  return new Date(t.year, t.month - 1, t.day, t.hour, t.minute, t.second).getTime();
}

/** Reads a calendar file and lists what falls between two times. Repeats are worked out here. */
export function readIcs(text: string, from: number, to: number, me = ''): { name: string; list: Omit<Busy, 'id' | 'cal'>[] } {
  const root = new ICAL.Component(ICAL.parse(text) as unknown[]), list: Omit<Busy, 'id' | 'cal'>[] = [];
  const all = root.getAllSubcomponents('vevent'), changed = new Map<string, Set<number>>();
  const time = (c: Part, name: string) => { const p = c.getFirstProperty(name), v = p?.getFirstValue() as Time | undefined; return p && v ? { v, zone: p.getParameter('tzid') as string | undefined } : null; };
  const uid = (c: Part) => String(c.getFirstPropertyValue('uid') ?? '');
  for (const c of all) { const r = time(c, 'recurrence-id'); if (r) changed.set(uid(c), (changed.get(uid(c)) ?? new Set()).add(ms(r.v, r.zone))); }
  for (const c of all) {
    const s = time(c, 'dtstart'), say = (n: string) => String(c.getFirstPropertyValue(n) ?? '').toUpperCase();
    if (!s || say('status') === 'CANCELLED') continue;
    const reply = c.getAllProperties('attendee').find((p) => me && String(p.getFirstValue()).toLowerCase() === `mailto:${me}`)?.getParameter('partstat');
    if (reply === 'DECLINED') continue;
    const e = time(c, 'dtend'), length = c.getFirstPropertyValue('duration') as InstanceType<typeof ICAL.Duration> | null, start = ms(s.v, s.zone), allDay = s.v.isDate;
    const span = Math.max(0, e ? ms(e.v, e.zone) - start : length ? length.toSeconds() * 1000 : allDay ? DAY : 0);
    const status = say('x-microsoft-cdo-busystatus'), place = String(c.getFirstPropertyValue('location') ?? '').trim();
    const add = (at: number) => {
      const d = new Date(at), end = allDay ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + Math.max(1, Math.round(span / DAY))).getTime() : at + span;
      if (at >= to || end < from || (end === from && span > 0)) return;
      list.push({ uid: `${uid(c)} ${at}`, title: String(c.getFirstPropertyValue('summary') ?? '').trim() || 'Busy', at, end, ...(allDay ? { allDay: true } : {}),
        ...(say('transp') === 'TRANSPARENT' || status === 'FREE' || status === 'WORKINGELSEWHERE' ? { free: true } : {}),
        ...(reply === 'NEEDS-ACTION' || reply === 'TENTATIVE' || status === 'TENTATIVE' || say('status') === 'TENTATIVE' ? { maybe: true } : {}), ...(place ? { place: place.slice(0, 120) } : {}) });
    };
    if (c.hasProperty('recurrence-id') || !(c.hasProperty('rrule') || c.hasProperty('rdate'))) { add(start); continue; }
    const skip = changed.get(uid(c)), it = new ICAL.Event(c, { exceptions: [], strictExceptions: true }).iterator();
    for (let n = 0, t = it.next(); t && n < 20_000 && list.length < 5000; n++, t = it.next()) { const at = ms(t, s.zone); if (at >= to) break; if (!skip?.has(at)) add(at); }
  }
  return { name: String(root.getFirstPropertyValue('x-wr-calname') ?? '').trim(), list };
}
