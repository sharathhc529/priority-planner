import type { FixedEvent, Item, Quad, Task } from './types';

export const MAX_PRIORITY = 3;
export const BLOCK = 15;
const MIN = 60_000;

export const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
/** The value a date and time field wants, in local time. */
export const toField = (t: number) => new Date(t - new Date(t).getTimezoneOffset() * MIN).toISOString().slice(0, 16);
export const isTask = (i: Item): i is Task => i.type === 'task';
export const isEvent = (i: Item): i is FixedEvent => i.type === 'event';

/** Sort key: where it was dragged to, or oldest first in Priority and newest first in Stored. */
export const place = (t: Task) => t.pos ?? (t.status === 'priority' ? t.createdAt : -t.updatedAt);
/** A sort key that falls between two neighbours. */
export const between = (a: Task | null, b: Task | null) => (a && b ? (place(a) + place(b)) / 2 : a ? place(a) + 60_000 : b ? place(b) - 60_000 : 0);

/** Where a task sits on the chart: the chosen box, or one worked out from its list and deadline. */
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
/** Share of the estimate already worked, from 0 to 100. A running block counts as it goes. */
export const progress = (t: Task, now: number) => {
  return Math.min(100, Math.round(((minutesDone(t) + used(t, now) / MIN) / Math.max(1, t.minutes)) * 100));
};
/** Time still needed. Never below one block, so an overrun task still asks for a real slot. */
export const minutesLeft = (t: Task) => Math.max(Math.min(BLOCK, t.minutes), t.minutes - minutesDone(t));

export function views(items: Item[], now: number) {
  const live = items.filter((i) => !i.deletedAt);
  const tasks = live.filter(isTask);
  const priority = tasks.filter((t) => t.status === 'priority').sort((a, b) => place(a) - place(b));
  const today = startOfDay(now);
  /** Everything still to come. Only today's count when working out what fits. */
  const meetings = live.filter(isEvent).filter((e) => e.at > now).sort((a, b) => a.at - b.at);
  const events = meetings.filter((e) => startOfDay(e.at) === today);
  // Stored tasks have deadlines too, and must not pass unseen.
  const dueSoon = tasks.filter((t) => t.status !== 'done' && t.due && startOfDay(t.due) <= today);
  return {
    priority,
    running: priority.find(isRunning) ?? null,
    paused: priority.filter((t) => !isRunning(t) && (t.run || t.blocks.length > 0)),
    stored: tasks.filter((t) => t.status === 'stored').sort((a, b) => place(a) - place(b)),
    done: tasks.filter((t) => t.status === 'done').sort((a, b) => (b.doneAt ?? b.updatedAt) - (a.doneAt ?? a.updatedAt)),
    events,
    meetings,
    blocksToday: items.filter(isTask).flatMap((t) => t.blocks).filter((b) => b.at >= today).length,
    doneToday: tasks.filter((t) => t.status === 'done' && (t.doneAt ?? 0) >= today).length,
    ahead: [
      ...[...events, ...meetings.slice(events.length, events.length + 3)].map((e) => ({ id: e.id, at: e.at, title: e.title, due: false })),
      ...dueSoon.map((t) => ({ id: t.id, at: t.due!, title: t.title, due: true })),
    ].sort((a, b) => a.at - b.at),
  };
}

/** Picks what to do next: tasks that fit before the next fixed event, soonest deadline first, then the order they were dragged into. */
export function suggest(priority: Task[], events: FixedEvent[], now: number, skip = 0) {
  const gap = events[0] ? Math.floor((events[0].at - now) / MIN) : null;
  const idle = priority.filter((t) => !isRunning(t));
  const fits = (t: Task) => gap === null || minutesLeft(t) <= gap;
  const order = [...idle.filter(fits).sort((a, b) => (a.due === b.due ? place(a) - place(b) : (a.due ?? Infinity) - (b.due ?? Infinity))), ...idle.filter((t) => !fits(t)).sort((a, b) => minutesLeft(a) - minutesLeft(b))];
  const task = order.length ? order[skip % order.length] : null;
  return { task, gap, next: events[0] ?? null, fits: task ? fits(task) : false, count: order.length };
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
export const about = (t: Task) => `About ${minutesLeft(t) < 60 ? `${minutesLeft(t)} min` : dur(minutesLeft(t))}`;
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
  if (d < 1) return 'parked today';
  if (d < 14) return `${d} day${d > 1 ? 's' : ''}`;
  return d < 60 ? `${Math.floor(d / 7)} weeks` : `${Math.floor(d / 30)} months`;
}

export const newTask = (p: Partial<Task> & { title: string }, now = Date.now()): Task => ({
  id: crypto.randomUUID(), type: 'task', status: 'stored', kind: 'reminder', minutes: BLOCK, due: null,
  doneAt: null, blocks: [], run: null, createdAt: now, updatedAt: now, deletedAt: null, ...p,
});
export const newEvent = (title: string, at: number, now = Date.now()): FixedEvent => ({
  id: crypto.randomUUID(), type: 'event', title, at, createdAt: now, updatedAt: now, deletedAt: null,
});

/** Reads a backup, and rejects anything that isn't one. */
export function parseBackup(text: string): Item[] {
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : data?.items;
  if (!Array.isArray(list)) throw new Error('No tasks found');
  return list.map((i) => {
    if (typeof i?.id !== 'string' || !i.id || i.id.includes('/') || typeof i.title !== 'string') throw new Error('Not a Now backup');
    const base = { createdAt: 0, updatedAt: 0, deletedAt: null };
    if (i.type === 'event' && typeof i.at === 'number') return { ...base, ...i } as FixedEvent;
    if (i.type !== 'task' || !['priority', 'stored', 'done'].includes(i.status) || typeof i.minutes !== 'number') throw new Error('Not a Now backup');
    return { ...newTask({ title: i.title }), ...base, ...i, blocks: Array.isArray(i.blocks) ? i.blocks : [] } as Task;
  });
}
/** Restoring only adds or updates: an item that is newer here stays as it is. */
export const mergeNewer = (have: Item[], incoming: Item[]) => {
  const at = new Map(have.map((i) => [i.id, i.updatedAt]));
  return incoming.filter((i) => i.updatedAt > (at.get(i.id) ?? -1));
};
