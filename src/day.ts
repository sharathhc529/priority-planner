import type { Day, Item } from './types';
import { startOfDay } from './logic';

/** What a day sheet starts with the first time. After that, each new day copies the one before it. */
const HABITS = ['Health', 'Work', 'Music'];
const PLAN = [['9:30–11', 'Must-do, phone away'], ['Late morning', 'Planning, discussions'], ['Lunch', 'Phone time, 15 min'], ['Afternoon', 'Should-dos'], ['4 PM', '30 min kept free for surprises'], ['End of day', '10-min review, close laptop'], ['Evening', 'Music, 20 min']].map(([at, text]) => ({ at, text }));
export const SHOULDS = 2, MOST_HABITS = 6, MOST_PLAN = 12;

const two = (n: number) => String(n).padStart(2, '0');
export const isDay = (i: Item): i is Day => i.type === 'day';
/** The date as it reads on the wall here, so a day is the same sheet on every device. */
export const dateOf = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
export const shift = (t: number, days: number) => { const d = new Date(startOfDay(t)); d.setDate(d.getDate() + days); return d.getTime(); };

/** A day's sheet, or a fresh one with the habits and time plan of the latest day before it. */
export function dayFor(days: Day[], t: number, now = Date.now()): Day {
  const date = dateOf(t), have = days.find((d) => d.date === date);
  if (have) return have;
  const last = days.filter((d) => d.date < date).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return { id: `day-${date}`, type: 'day', title: `Day sheet ${date}`, date, must: null, shoulds: [], step: '', good: '', habits: last?.habits ?? HABITS, ticked: [], plan: last?.plan ?? PLAN, looked: false, kept: [], createdAt: now, updatedAt: now, deletedAt: null };
}
/** Ticks over the seven days that end on this one, out of all there could be. */
export function week(days: Day[], t: number, habits: string[]) {
  const from = dateOf(shift(t, -6)), to = dateOf(t);
  return { n: days.filter((d) => d.date >= from && d.date <= to).reduce((s, d) => s + d.ticked.length, 0), of: habits.length * 7 };
}

/** The time plan as lines of text, for editing: "9:30–11: Must-do". */
export const planText = (p: Day['plan']) => p.map((r) => (r.at ? `${r.at}: ${r.text}` : r.text)).join('\n');
export const readPlan = (s: string): Day['plan'] => s.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, MOST_PLAN).map((l) => { const n = l.indexOf(': '); return n < 0 ? { at: '', text: l.slice(0, 80) } : { at: l.slice(0, n).trim().slice(0, 20), text: l.slice(n + 2).trim().slice(0, 80) }; });
export const readHabits = (s: string) => [...new Set(s.split('\n').map((l) => l.trim().slice(0, 40)).filter(Boolean))].slice(0, MOST_HABITS);

/** Fills in anything a backup left out or got wrong. */
export function mendDay(i: Partial<Day> & { id: string; title: string; date: string }): Day {
  const words = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []), line = (x: unknown) => (typeof x === 'string' ? x : '');
  return { createdAt: 0, updatedAt: 0, deletedAt: null, ...i, type: 'day', must: typeof i.must === 'string' ? i.must : null, shoulds: words(i.shoulds).slice(0, SHOULDS), step: line(i.step), good: line(i.good), habits: words(i.habits), ticked: words(i.ticked), kept: words(i.kept), looked: Boolean(i.looked),
    plan: Array.isArray(i.plan) ? i.plan.filter((r) => typeof r?.at === 'string' && typeof r?.text === 'string') : [] };
}
