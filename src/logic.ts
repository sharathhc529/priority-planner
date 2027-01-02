import type { FixedEvent, Item, Quad, Repeat, Slots, Task, Note } from './types';
import { isNote } from './note';
import { isDay, mendDay } from './day';
import { needsYou } from './repeat';

/** One flower in the garden, in minutes. */
export const BLOCK = 15;
/** Room kept in the day's plan for a task that has never been started. */
const ROOM = 30;
const MIN = 60_000;

export const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
/** The value a date and time field wants, in local time. */
export const toField = (t: number) => new Date(t - new Date(t).getTimezoneOffset() * MIN).toISOString().slice(0, 16);
export const isTask = (i: Item): i is Task => i.type === 'task';
export const inArchive = (t: Task) => t.status === 'stored' && Boolean(t.archived);
export const isRepeat = (i: Item): i is Repeat => i.type === 'repeat';
export const isSlots = (i: Item): i is Slots => i.type === 'slots';
export const isEvent = (i: Item): i is FixedEvent => i.type === 'event';

/** Sort key: where it was dragged to, or oldest first in Priority and newest first in the rest. */
export const place = (t: Task | Note) => t.pos ?? (t.type === 'note' ? -t.createdAt : t.status === 'priority' ? t.createdAt : -t.updatedAt);
/** A sort key that falls between two neighbours. */
export const between = (a: Task | Note | null, b: Task | Note | null) => (a && b ? (place(a) + place(b)) / 2 : a ? place(a) + 60_000 : b ? place(b) - 60_000 : 0);

/** Which built-in tag a task has: the chosen one, or one worked out from its list and deadline. */
export const quadOf = (t: Task, now: number): Quad => {
  if (t.quad) return t.quad;
  const urgent = t.due !== null && t.due - now < 48 * 60 * MIN;
  return t.status === 'priority' ? (urgent ? 'do' : 'plan') : urgent ? 'quick' : 'later';
};

/** Paused means the clock is stopped, with the rest of the block kept. */
export const isRunning = (t: Task) => Boolean(t.run && t.run.held == null);
/** Milliseconds used of the block under way. */
export const used = (t: Task, now: number) => (t.run ? Math.min(t.run.minutes * MIN, Math.max(0, t.run.held ?? now - t.run.startedAt)) : 0);
export const blockLeft = (t: Task, now: number) => (t.run ? t.run.minutes * MIN - used(t, now) : 0);
export const pauseRun = (t: Task, now: number): Task => (isRunning(t) ? (blockLeft(t, now) > 0 ? { ...t, run: { ...t.run!, held: used(t, now) } } : stopRun(t, now)) : t);

export const minutesDone = (t: Task) => t.blocks.reduce((n, b) => n + b.min, 0);
/** How far the block under way has got, from 0 to 100. */
export const progress = (t: Task, now: number) => (t.run ? Math.min(100, Math.round(used(t, now) / (t.run.minutes * MIN) * 100)) : 0);
/** Room to keep for a task in the day's plan: the rest of a block that has begun, or the length used last. */
export const room = (t: Task, now: number) => (t.run ? Math.max(1, Math.ceil(blockLeft(t, now) / MIN)) : t.minutes);

/** How many of these moments fell on each of the last days, today last. */
export function lastDays(times: number[], count: number, now: number) {
  const days = Array.from({ length: count }, (_, i) => { const d = new Date(startOfDay(now)); d.setDate(d.getDate() - (count - 1 - i)); return { at: d.getTime(), n: 0 }; });
  const at = new Map(days.map((d) => [d.at, d]));
  for (const t of times) { const d = at.get(startOfDay(t)); if (d) d.n++; }
  return days;
}

export interface Pick { t: Task; why: string; late?: boolean }
/** Every task that could be picked up, most pressing first, each with the reason it is there. */
export function pickUp(v: ReturnType<typeof views>, now: number): Pick[] {
  const open = [...v.priority, ...v.stored].filter((t) => !isRunning(t)), out: Pick[] = [], seen = new Set<string>();
  const take = (list: Task[], why: (t: Task) => string, late?: boolean) => list.forEach((t) => { if (!seen.has(t.id)) { seen.add(t.id); out.push({ t, why: why(t), late }); } });
  const due = open.filter((t) => t.due).sort((a, b) => a.due! - b.due!);
  take(due.filter((t) => t.due! <= now), (t) => dueText(t.due!, now), true);
  take(due.filter((t) => startOfDay(t.due!) === startOfDay(now)), (t) => dueText(t.due!, now), true);
  take(v.paused, (t) => (minutesDone(t) ? `Already started, ${dur(minutesDone(t))} worked` : 'Already started'));
  // Priority keeps its own order.
  const idle = v.priority.filter((t) => !isRunning(t));
  take(idle, (t) => (t.due ? dueText(t.due, now) : 'In Priority'));
  take(due.filter((t) => t.due! - now < 3 * 1440 * MIN), (t) => dueText(t.due!, now));
  take([...v.stored].sort((a, b) => a.updatedAt - b.updatedAt), (t) => { const d = age(t.updatedAt, now); return d === 'today' ? 'Next on your list' : `Waiting for ${d}`; });
  return out;
}

export function views(items: Item[], now: number) {
  const live = items.filter((i) => !i.deletedAt);
  const tasks = live.filter(isTask);
  const priority = tasks.filter((t) => t.status === 'priority').sort((a, b) => place(a) - place(b));
  const today = startOfDay(now);
  /** Everything still to come. Only today's count when working out what fits. */
  const allEvents = live.filter(isEvent).sort((a, b) => a.at - b.at);
  const meetings = allEvents.filter((e) => (e.end ?? e.at) > now);
  const events = meetings.filter((e) => e.at > now && !e.allDay && startOfDay(e.at) === today);
  const soon = meetings.filter((e) => startOfDay(e.at) <= today), coming = meetings.filter((e) => startOfDay(e.at) > today).slice(0, 3);
  // Tasks outside Priority have deadlines too, and must not pass unseen.
  const dueSoon = tasks.filter((t) => t.status !== 'done' && !inArchive(t) && t.due && startOfDay(t.due) <= today);
  const repeats = live.filter(isRepeat).filter((r) => !r.doneAt).sort((a, b) => a.next - b.next);
  // On the dashboard once their reminding has begun.
  const calling = repeats.filter((r) => needsYou(r, now));
  return {
    priority,
    repeats,
    /** Deleted items are kept, latest first, so they can be brought back. */
    gone: items.filter((i) => i.deletedAt).sort((a, b) => b.deletedAt! - a.deletedAt!),
    /** Every time any reminder was done, newest first. Deleting a reminder doesn't erase that. */
    repeatLog: items.filter(isRepeat).flatMap((r) => r.log.map((l) => ({ ...l, r }))).sort((a, b) => b.at - a.at),
    calling,
    running: priority.find(isRunning) ?? null,
    paused: priority.filter((t) => !isRunning(t) && (t.run || t.blocks.length > 0)),
    inProgress: priority.filter((t) => t.run || t.blocks.length > 0).length,
    /** Put away, latest first. */
    archive: tasks.filter(inArchive).sort((a, b) => b.archived! - a.archived!),
    stored: tasks.filter((t) => t.status === 'stored' && !t.archived).sort((a, b) => place(a) - place(b)),
    done: tasks.filter((t) => t.status === 'done').sort((a, b) => (b.doneAt ?? b.updatedAt) - (a.doneAt ?? a.updatedAt)),
    events,
    meetings,
    allEvents,
    notes: live.filter(isNote).sort((a, b) => place(a) - place(b)),
    days: live.filter(isDay),
    slots: live.filter(isSlots).sort((a, b) => b.createdAt - a.createdAt),
    /** Every stretch of work on any task. */
    blocks: tasks.flatMap((t) => t.blocks),
    ahead: [
      ...[...soon, ...coming].map((e) => ({ id: e.id, at: e.at, title: e.title, due: false, allDay: e.allDay })),
      ...calling.map((r) => ({ id: r.id, at: r.next, title: r.title, due: true, allDay: false })),
      ...dueSoon.map((t) => ({ id: t.id, at: t.due!, title: t.title, due: true, allDay: false })),
    ].sort((a, b) => a.at - b.at),
  };
}

/** Ends the running block and records it. Under a minute doesn't count as a block. */
export function stopRun(t: Task, now: number): Task {
  if (!t.run) return t;
  const min = Math.round(used(t, now) / MIN);
  return { ...t, run: null, blocks: min >= 1 ? [...t.blocks, { at: now, min }] : t.blocks };
}

export const dur = (m: number) => {
  const h = Math.floor(m / 60), r = Math.round(m % 60);
  return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`;
};
export const clock = (t: number) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
export const heading = (t: number) =>
  `${new Date(t).toLocaleDateString('en-GB', { weekday: 'long' })}, ${new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase()}`;
export function dueText(due: number, now: number) {
  const days = Math.round((startOfDay(due) - startOfDay(now)) / 86_400_000);
  if (due < now) return days === 0 ? `Was due ${clock(due)}` : 'Overdue';
  if (days === 0) return `Due ${clock(due)} today`;
  if (days === 1) return `Due ${clock(due)} tomorrow`;
  return `Due ${new Date(due).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
}
export function dayText(t: number, now: number) {
  const days = Math.round((startOfDay(t) - startOfDay(now)) / 86_400_000);
  return days === 1 ? 'Tomorrow' : new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
export function age(t: number, now: number) {
  const d = Math.round((startOfDay(now) - startOfDay(t)) / 86_400_000);
  if (d < 1) return 'today';
  if (d < 14) return `${d} day${d > 1 ? 's' : ''}`;
  return d < 60 ? `${Math.floor(d / 7)} weeks` : `${Math.floor(d / 30)} months`;
}

export const newTask = (p: Partial<Task> & { title: string }, now = Date.now()): Task => ({
  id: crypto.randomUUID(), type: 'task', status: 'stored', kind: 'reminder', minutes: ROOM, due: null,
  doneAt: null, blocks: [], run: null, createdAt: now, updatedAt: now, deletedAt: null, ...p,
});
export const newEvent = (title: string, at: number, now = Date.now()): FixedEvent => ({
  id: crypto.randomUUID(), type: 'event', title, at, createdAt: now, updatedAt: now, deletedAt: null,
});

export const newSlots = (p: Partial<Slots> & { title: string; windows: Slots['windows']; minutes: number; gap: number }, now = Date.now()): Slots => ({ id: crypto.randomUUID(), type: 'slots', createdAt: now, updatedAt: now, deletedAt: null, ...p });
export const newRepeat = (p: Partial<Repeat> & { title: string; next: number }, now = Date.now()): Repeat => ({
  id: crypto.randomUUID(), type: 'repeat', first: p.next, every: 'year', rule: 'date', before: 7, doneAt: null, log: [], createdAt: now, updatedAt: now, deletedAt: null, ...p,
});

/** Reads a backup, and rejects anything that isn't one. */
export function parseBackup(text: string): Item[] {
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : data?.items;
  if (!Array.isArray(list)) throw new Error('No tasks found');
  return list.map((i) => {
    if (typeof i?.id !== 'string' || !i.id || i.id.includes('/') || typeof i.title !== 'string') throw new Error('Not a Now backup');
    const base = { createdAt: 0, updatedAt: 0, deletedAt: null };
    if (i.type === 'note') return { ...base, ...i, text: typeof i.text === 'string' ? i.text : '', kept: Number.isFinite(i.kept) ? i.kept : i.createdAt || 0 } as Note;
    if (i.type === 'day' && /^\d{4}-\d\d-\d\d$/.test(i.date)) return mendDay(i);
    if (i.type === 'event' && typeof i.at === 'number') return { ...base, ...i } as FixedEvent;
    if (i.type === 'slots' && i.minutes >= 5 && Array.isArray(i.windows) && i.windows.every((w: { from?: unknown; to?: unknown } | null) => Number.isFinite(w?.from) && Number.isFinite(w?.to))) return { ...base, ...i, gap: Math.max(0, Number(i.gap) || 0) } as Slots;
    if (i.type === 'repeat' && Number.isFinite(i.next) && Number.isFinite(i.first) && ['week', 'month', 'quarter', 'half', 'year', 'once'].includes(i.every) && ['date', 'nth', 'last'].includes(i.rule))
      return { ...newRepeat({ title: i.title, next: i.next }), ...base, ...i, before: Math.max(0, Math.min(365, Number(i.before) || 0)), amount: typeof i.amount === 'string' ? i.amount : null, log: Array.isArray(i.log) ? i.log.filter((l: { at?: unknown; due?: unknown } | null) => Number.isFinite(l?.at) && Number.isFinite(l?.due)) : [] } as Repeat;
    if (i.type !== 'task' || !['priority', 'stored', 'done'].includes(i.status) || typeof i.minutes !== 'number') throw new Error('Not a Now backup');
    return { ...newTask({ title: i.title }), ...base, ...i, blocks: Array.isArray(i.blocks) ? i.blocks : [], at: Number.isFinite(i.at) ? i.at : null, tags: Array.isArray(i.tags) ? i.tags.filter((x: unknown) => typeof x === 'string' && x).map((x: string) => x.slice(0, 24)) : [] } as Task;
  });
}
/** Restoring only adds or updates: an item that is newer here stays as it is. */
export const mergeNewer = (have: Item[], incoming: Item[]) => {
  const at = new Map(have.map((i) => [i.id, i.updatedAt]));
  return incoming.filter((i) => i.updatedAt > (at.get(i.id) ?? -1));
};
