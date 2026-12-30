import type { Repeat } from './types';
import { clock, startOfDay } from './logic';

const DAY = 86_400_000;
export type Every = Repeat['every'];
export type Rule = Repeat['rule'];
export const EVERY: [Every, string][] = [['week', 'Week'], ['month', 'Month'], ['quarter', '3 months'], ['half', '6 months'], ['year', 'Year'], ['once', 'Just once']];
const MONTHS: Record<Every, number> = { week: 0, month: 1, quarter: 3, half: 6, year: 12, once: 0 };
/** Google Calendar can warn at most four weeks ahead. */
export const MAX_CALENDAR = 28;

const nth = (d: Date) => Math.ceil(d.getDate() / 7);
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
const ORD = ['', 'first', 'second', 'third', 'fourth'];
const th = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const weekday = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long' });
const month = (d: Date) => d.toLocaleDateString('en-GB', { month: 'long' });

/** The date k steps after the first one. Short months use their last day, and the 31st comes back after them. */
function step(r: Pick<Repeat, 'first' | 'every' | 'rule'>, k: number) {
  const f = new Date(r.first), at = (y: number, m: number, d: number) => new Date(y, m, d, f.getHours(), f.getMinutes()).getTime();
  if (r.every === 'once') return r.first;
  if (r.every === 'week') return at(f.getFullYear(), f.getMonth(), f.getDate() + 7 * k);
  const first = new Date(f.getFullYear(), f.getMonth() + k * MONTHS[r.every], 1), y = first.getFullYear(), m = first.getMonth();
  if (r.rule === 'date') return at(y, m, Math.min(f.getDate(), daysIn(y, m)));
  if (r.rule === 'last') { const end = daysIn(y, m), back = (new Date(y, m, end).getDay() - f.getDay() + 7) % 7; return at(y, m, end - back); }
  return at(y, m, 1 + (f.getDay() - first.getDay() + 7) % 7 + 7 * (nth(f) - 1));
}
/** The first date in the plan after this moment, or null when it happens only once. */
export function after(r: Pick<Repeat, 'first' | 'every' | 'rule'>, t: number): number | null {
  if (r.every === 'once') return r.first > t ? r.first : null;
  const gap = r.every === 'week' ? 7 * DAY : MONTHS[r.every] * 28 * DAY;
  let k = Math.max(0, Math.floor((t - r.first) / (gap * 1.12)) - 1);
  while (step(r, k) <= t) k++;
  return step(r, k);
}
/** Every date due from one moment to another, an overdue one first. */
export function between(r: Repeat, to: number) {
  const out: number[] = [];
  for (let t: number | null = r.next; t !== null && t < to && out.length < 60; t = after(r, t)) out.push(t);
  return out;
}
/** Counting from another day, such as the day it was done. */
export const later = (every: Every, from: number, time: number) => {
  const d = new Date(from), c = new Date(time);
  return step({ first: new Date(d.getFullYear(), d.getMonth(), d.getDate(), c.getHours(), c.getMinutes()).getTime(), every, rule: 'date' }, 1);
};

/** The ways a date can repeat: same date, or same weekday in the same week of the month. */
export function rules(first: number, every: Every): [Rule, string][] {
  const d = new Date(first), end = daysIn(d.getFullYear(), d.getMonth()), n = nth(d);
  const list: Rule[] = ['date', ...(n <= 4 ? ['nth' as const] : []), ...(d.getDate() + 7 > end ? ['last' as const] : [])];
  return list.map((rule) => [rule, says({ first, every, rule })]);
}
/** The plan in words. */
export function says({ first, every, rule }: Pick<Repeat, 'first' | 'every' | 'rule'>) {
  const d = new Date(first);
  if (every === 'once') return 'Just once';
  if (every === 'week') return `Every ${weekday(d)}`;
  const day = rule === 'date' ? th(d.getDate()) : `${rule === 'last' ? 'last' : ORD[nth(d)]} ${weekday(d)}`;
  if (every === 'year') return rule === 'date' ? `Every year on ${d.getDate()} ${month(d)}` : `Every year on the ${day} of ${month(d)}`;
  return `${every === 'month' ? 'Every month' : every === 'quarter' ? 'Every 3 months' : 'Every 6 months'} on the ${day}`;
}
/** The same plan for Google Calendar. */
export function rrule({ first, every, rule }: Repeat) {
  if (every === 'once') return null;
  const d = new Date(first), day = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][d.getDay()], n = d.getDate();
  if (every === 'week') return `RRULE:FREQ=WEEKLY;BYDAY=${day}`;
  // For the 29th to 31st, "the latest of these that exists" gives short months their last day.
  const on = rule === 'last' ? `BYDAY=-1${day}` : rule === 'nth' ? `BYDAY=${nth(d)}${day}` : n > 28 ? `BYMONTHDAY=${Array.from({ length: n - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1` : `BYMONTHDAY=${n}`;
  return every === 'year' ? `RRULE:FREQ=YEARLY;BYMONTH=${d.getMonth() + 1};${on}` : `RRULE:FREQ=MONTHLY;INTERVAL=${MONTHS[every]};${on}`;
}

export const daysTo = (t: number, now: number) => Math.round((startOfDay(t) - startOfDay(now)) / DAY);
/** When reminding begins: so many days before, at the same time of day. */
export const warnAt = (r: Repeat) => { const d = new Date(r.next); d.setDate(d.getDate() - r.before); return d.getTime(); };
export const needsYou = (r: Repeat, now: number) => !r.doneAt && startOfDay(warnAt(r)) <= now;
export const inDays = (t: number, now: number) => { const n = daysTo(t, now); return n < 0 ? `${-n} day${n < -1 ? 's' : ''} overdue` : n === 0 ? (t < now ? 'Due today' : `Today, ${clock(t)}`) : n === 1 ? 'Tomorrow' : n < 60 ? `In ${n} days` : `In ${Math.round(n / 30.4)} months`; };
/** How the day it was done compares with the day it was due. */
export const timing = (at: number, due: number) => { const n = daysTo(at, due); return n === 0 ? 'On the day' : `${Math.abs(n)} day${Math.abs(n) > 1 ? 's' : ''} ${n > 0 ? 'late' : 'early'}`; };
export const longDate = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** Common ones to start from. The timing is only a starting point, since each policy and vehicle differs. */
export const PRESETS: { title: string; every: Every; before: number }[] = [
  { title: 'Emission test', every: 'half', before: 15 }, { title: 'LIC premium', every: 'year', before: 15 }, { title: 'Vehicle insurance', every: 'year', before: 28 },
  { title: 'FD maturity', every: 'once', before: 7 }, { title: 'RD instalment', every: 'month', before: 3 }, { title: 'Credit card bill', every: 'month', before: 3 },
  { title: 'Property tax', every: 'year', before: 28 }, { title: 'Water the plants', every: 'week', before: 0 },
];

const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const WD = 'sun mon tue wed thu fri sat'.split(' ');
/** Reads a line such as "LIC 15 Jan yearly 10 days before". Whatever isn't understood stays in the title. */
export function read(text: string, now: number) {
  let rest = ` ${text} `;
  const out: { title: string; every?: Every; before?: number; day?: number } = { title: '' };
  const take = (re: RegExp) => { const m = rest.match(re); if (m) rest = rest.replace(m[0], ' '); return m; };
  const early = take(/\b(?:remind(?: me)? )?(\d{1,3}) (day|week)s? (?:before|early|earlier|ahead|prior)\b/i);
  if (early) out.before = Math.min(365, Number(early[1]) * (early[2].toLowerCase() === 'week' ? 7 : 1));
  const every: [RegExp, Every][] = [[/\b(?:every (?:6|six) months?|half[- ]?yearly|6 monthly)\b/i, 'half'], [/\b(?:every (?:3|three) months?|quarterly|3 monthly)\b/i, 'quarter'], [/\b(?:every year|yearly|annual(?:ly)?)\b/i, 'year'], [/\b(?:every month|monthly)\b/i, 'month'], [/\b(?:every week|weekly)\b/i, 'week'], [/\b(?:just )?once\b/i, 'once']];
  for (const [re, e] of every) if (take(re)) { out.every = e; break; }
  const y = new Date(now).getFullYear(), mon = `(${MON.join('|')})[a-z]*`;
  const make = (d: number, m: number, yr?: string) => {
    const year = yr ? Number(yr) : y, t = new Date(year, m, d);
    if (d < 1 || d > daysIn(year, m)) return;
    if (!yr && t.getTime() < startOfDay(now)) t.setFullYear(y + 1);
    out.day = t.getTime();
  };
  let m = take(new RegExp(`\\b(?:on )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${mon}\\b(?:,? (20\\d\\d)\\b)?`, 'i'));
  if (m) make(Number(m[1]), MON.indexOf(m[2].toLowerCase()), m[3]);
  else if ((m = take(new RegExp(`\\b(?:on )?${mon} (\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (20\\d\\d)\\b)?`, 'i')))) make(Number(m[2]), MON.indexOf(m[1].toLowerCase()), m[3]);
  else if ((m = take(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d\d)\b/))) { if (Number(m[2]) >= 1 && Number(m[2]) <= 12) make(Number(m[1]), Number(m[2]) - 1, m[3]); }
  else if ((m = take(/\b(?:on )?(?:the )?(\d{1,2})(?:st|nd|rd|th)\b(?: of)?/i))) { const n = Number(m[1]), d = new Date(now); if (n >= 1 && n <= 31) { let k = 0; const at = () => { const e = new Date(d.getFullYear(), d.getMonth() + k, 1); return new Date(e.getFullYear(), e.getMonth(), Math.min(n, daysIn(e.getFullYear(), e.getMonth()))).getTime(); }; if (at() < startOfDay(now)) k = 1; out.day = at(); } }
  else if ((m = take(/\b(?:every |on )?(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)day\b/i))) { const w = WD.indexOf(m[1].slice(0, 3).toLowerCase()), d = new Date(startOfDay(now)); d.setDate(d.getDate() + (w - d.getDay() + 7) % 7); out.day = d.getTime(); if (/every/i.test(m[0])) out.every ??= 'week'; }
  else if (take(/\btomorrow\b/i)) out.day = startOfDay(startOfDay(now) + 1.5 * DAY);
  out.title = rest.replace(/\s+/g, ' ').replace(/[\s,;-]+$/, '').replace(/\b(?:every|on|due|by)$/i, '').trim();
  return out;
}
