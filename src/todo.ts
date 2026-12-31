import { useSyncExternalStore } from 'react';
import type { FixedEvent, Repeat, Task } from './types';
import type { Busy } from './busy';
import { hours } from './busy';
import { isRunning, minutesLeft, pickUp, startOfDay, type views } from './logic';
import { endOf } from './slots';

const MIN = 60_000, HOUR = 60 * MIN, KEY = 'now.todoSlots';
export const DAY = 24 * HOUR;
/** A task is late once its time is this far gone. */
const GRACE = 15 * MIN;
export const HOURS = [1, 2, 3, 4, 6, 8, 12];
export const MOST_SPLITS = 4;

/** Where the next 24 hours are divided. None means one list for the whole day. */
let kept: number[] | null = null;
const read = () => { try { const s = localStorage.getItem(KEY); return s === null ? [3, 6] : s.split(',').map(Number).filter((h) => HOURS.includes(h)); } catch { return [3, 6]; } };
const splits = () => (kept ??= read());
const watching = new Set<() => void>();
export const setSplits = (l: number[]) => { kept = [...l].sort((a, b) => a - b); try { localStorage.setItem(KEY, kept.join(',')); } catch { /* lasts for this visit */ } watching.forEach((f) => f()); };
export const useSplits = () => useSyncExternalStore((f) => { watching.add(f); return () => { watching.delete(f); }; }, splits);
export const slotName = (n: number, l: number[]) => (n === l.length ? (n ? 'Later, within a day' : 'Next 24 hours') : n ? `Then, up to ${l[n]} hours` : `Next ${l[0] === 1 ? 'hour' : `${l[0]} hours`}`);

export interface Row { id: string; at: number; end: number; title: string; t?: Task; e?: FixedEvent; r?: Repeat; g?: Busy; clash?: boolean }
export interface Part { name: string; from: number; to: number; rows: Row[]; free: number }

/** Times you could still use in the next 24 hours: your own hours, or until midnight when it's already late. */
function windows(now: number): [number, number][] {
  const [a, b] = hours(), d = new Date(now), at = (day: number, h: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + day, h).getTime();
  const stop = now > at(0, b) - 30 * MIN ? at(1, 0) : at(0, b);
  return ([[Math.max(now, at(0, a)), stop], [at(1, a), Math.min(at(1, b), now + DAY)]] as [number, number][]).filter(([s, e]) => e > s);
}
type Span = [number, number];
/** What is left of some stretches of time once the taken parts are out. */
function open(spans: Span[], busy: Span[]): Span[] {
  const taken = [...busy].sort((a, b) => a[0] - b[0]), out: Span[] = [];
  for (const [s, e] of spans) {
    let at = s;
    for (const [x, y] of taken) { if (y <= at || x >= e) continue; if (x > at) out.push([at, x]); at = Math.max(at, y); }
    if (e > at) out.push([at, e]);
  }
  return out;
}
const five = (t: number) => Math.ceil(t / (5 * MIN)) * 5 * MIN;
const cut = (l: Span[], from: number, to: number) => l.map(([s, e]) => [Math.max(s, from), Math.min(e, to)] as Span).filter(([s, e]) => e > s);
/** The first opening long enough, from a given moment on. */
export function nextFree(minutes: number, now: number, busy: Span[], from = now, to = now + DAY): number | null {
  for (const [s, e] of cut(open(windows(now), busy), from, to)) if (e - five(s) >= minutes * MIN) return five(s);
  return null;
}

export type Todo = ReturnType<typeof todo>;
export function todo(v: ReturnType<typeof views>, google: Busy[], now: number, split: number[]) {
  const end = now + DAY, mine = [...v.priority, ...v.stored].filter((t) => t.at && !isRunning(t));
  const late = mine.filter((t) => t.at! + GRACE < now).sort((a, b) => a.at! - b.at!);
  const rows: Row[] = [
    ...mine.filter((t) => t.at! + GRACE >= now && t.at! < end).map((t) => ({ id: t.id, at: t.at!, end: t.at! + minutesLeft(t) * MIN, title: t.title, t })),
    ...v.meetings.filter((e) => !e.allDay && e.at < end).map((e) => ({ id: e.id, at: e.at, end: endOf(e), title: e.title, e })),
    ...google.filter((b) => !b.allDay && !b.free && b.end > now && b.at < end).map((b) => ({ id: b.id, at: b.at, end: b.end, title: b.title, g: b })),
    ...v.repeats.filter((r) => r.next > now && r.next < end).map((r) => ({ id: r.id, at: r.next, end: r.next, title: r.title, r })),
  ].sort((a, b) => a.at - b.at || a.end - b.end);
  for (const r of rows) if (r.t) r.clash = rows.some((o) => o !== r && o.at < r.end && r.at < o.end);
  const busy: Span[] = rows.filter((r) => r.end > r.at).map((r) => [r.at, r.end]);
  if (v.running) busy.push([now, now + minutesLeft(v.running) * MIN]);
  const spare = open(windows(now), busy), edges = [...split, 24];
  const parts: Part[] = edges.map((h, n) => {
    const from = n ? now + edges[n - 1] * HOUR : now, to = now + h * HOUR;
    // The first slot also holds what has already begun.
    return { name: slotName(n, split), from, to, rows: rows.filter((r) => (n === 0 || r.at >= from) && r.at < to), free: cut(spare, from, to).reduce((s, [a, b]) => s + b - a, 0) / MIN };
  });
  const gaps = spare.filter(([s]) => s < end), longest = gaps.reduce<Span | null>((m, g) => (!m || g[1] - g[0] > m[1] - m[0] ? g : m), null);
  const need = pickUp(v, now).filter((p) => p.t.at == null);
  return {
    rows, late, parts, busy, need, longest,
    /** Deadlines inside the day, soonest first. */
    due: [...v.priority, ...v.stored].filter((t) => t.due && t.due > now && t.due < end).sort((a, b) => a.due! - b.due!),
    /** Reminders that are due or overdue have no time left to plan. */
    owed: v.repeats.filter((r) => r.next <= now),
    wholeDay: [...v.meetings.filter((e) => e.allDay && e.at <= now).map((e) => e.title), ...google.filter((b) => b.allDay && !b.free && b.at <= now && b.end > now).map((b) => b.title)],
    /** Worth planning without being asked: what is late, in Priority, or due within the day. */
    ripe: [...late, ...need.filter((p) => p.t.status === 'priority' || (p.t.due && p.t.due < end)).map((p) => p.t)],
    doneToday: v.done.filter((t) => startOfDay(t.doneAt ?? 0) === startOfDay(now)),
  };
}

/** Gives each task the next opening that fits, with ten minutes to breathe in between. */
export function planDay(list: Task[], d: Todo, now: number) {
  const busy = [...d.busy], out: { t: Task; at: number }[] = [];
  for (const t of list) {
    const need = minutesLeft(t), at = nextFree(need, now, busy);
    if (at === null) continue;
    out.push({ t, at });
    busy.push([at, at + (need + 10) * MIN]);
  }
  return out;
}
/** The moment a clock time next comes round, which is always within 24 hours. */
export function nextAt(time: string, now: number) {
  const [h, m] = time.split(':').map(Number), d = new Date(now);
  d.setHours(h, m, 0, 0);
  if (d.getTime() < now - MIN) d.setDate(d.getDate() + 1);
  return d.getTime();
}
