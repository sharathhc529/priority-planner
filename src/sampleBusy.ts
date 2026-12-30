import type { Busy, Saved } from './busy';
import { addDays } from './busy';

/** Made-up calendars for the preview build. */
export function sampleBusy(now: number): Saved {
  const list: Busy[] = [], put = (cal: string, title: string, n: number, h: number, long: number, more: Partial<Busy> = {}) => { const d = new Date(addDays(now, n)); d.setHours(0, h * 60); list.push({ id: `${cal}${title}${n}`, cal, title, at: d.getTime(), end: d.getTime() + long * 3_600_000, ...more }); };
  const whole = (cal: string, title: string, n: number, more: Partial<Busy> = {}) => list.push({ id: `${cal}${title}${n}`, cal, title, at: addDays(now, n), end: addDays(now, n + 1), allDay: true, ...more });
  for (let n = 0; n < 30; n++) {
    const d = new Date(addDays(now, n)), w = d.getDay(), week = Math.floor(n / 7);
    if (w > 0 && w < 6) put('work', 'Team sync', n, 10, 0.5);
    if (w === 1 && week % 2 === 0) { put('work', 'Sprint planning', n, 11, 2); put('work', 'Backlog review', n, 15, 1); }
    if (w === 2) put('work', 'Design review', n, 14, 1.5, week === 1 ? { maybe: true } : {});
    if (w === 3) { put('work', 'Release call', n, 16, 1); if (week === 1) put('me', 'Bank visit', n, 16.5, 1); }
    if (w === 4) put('work', 'One to one', n, 15, 0.5);
    if (w === 5 && week % 2) put('work', 'Sprint demo', n, 16, 1.5);
    if (w === 2 || w === 4) put('me', 'Badminton', n, 19, 1.5, { place: 'Club court' });
    if (w === 6) put('home', 'Music class', n, 9, 1);
    if (w === 0 && week % 2) put('home', 'Family lunch', n, 12.5, 2.5);
    if (d.getDate() === 1 && d.getMonth() === 0) whole('hol', "New Year's Day", n, { free: true });
    if (d.getDate() === 14 && d.getMonth() === 0) whole('hol', 'Makara Sankranti', n, { free: true });
    if (d.getDate() === 26 && d.getMonth() === 0) whole('hol', 'Republic Day', n, { free: true });
  }
  whole('me', 'Out of town', 17);
  const mine = (l: string[]) => list.filter((b) => l.includes(b.cal));
  return { who: 'sample', accounts: [
    { email: 'you@gmail.com', at: now, list: mine(['me', 'home', 'hol']), cals: [{ id: 'me', name: 'Personal', color: '#7b5ea7', on: true }, { id: 'home', name: 'Family', color: '#d98e04', on: true }, { id: 'hol', name: 'Holidays in India', color: '#0b8043', on: true }] },
    { email: 'you@work.com', at: now, list: mine(['work']), cals: [{ id: 'work', name: 'Work', color: '#c0392b', on: true }] },
  ] };
}
