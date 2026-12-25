import type { FixedEvent, Item, Task } from './types';

export const MAX_PRIORITY = 3;
export const BLOCK = 15;
const MIN = 60_000;

export const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
export const isTask = (i: Item): i is Task => i.type === 'task';
export const isEvent = (i: Item): i is FixedEvent => i.type === 'event';

export const minutesDone = (t: Task) => t.blocks.reduce((n, b) => n + b.min, 0);
/** Time still needed. Never below one block, so an overrun task still asks for a real slot. */
export const minutesLeft = (t: Task) => Math.max(Math.min(BLOCK, t.minutes), t.minutes - minutesDone(t));

export function views(items: Item[], now: number) {
  const live = items.filter((i) => !i.deletedAt);
  const tasks = live.filter(isTask);
  const priority = tasks.filter((t) => t.status === 'priority').sort((a, b) => a.createdAt - b.createdAt);
  const events = live.filter(isEvent).filter((e) => e.at > now && startOfDay(e.at) === startOfDay(now)).sort((a, b) => a.at - b.at);
  const today = startOfDay(now);
  return {
    priority,
    running: priority.find((t) => t.run) ?? null,
    paused: priority.filter((t) => !t.run && t.blocks.length > 0),
    stored: tasks.filter((t) => t.status === 'stored').sort((a, b) => b.updatedAt - a.updatedAt),
    done: tasks.filter((t) => t.status === 'done').sort((a, b) => (b.doneAt ?? b.updatedAt) - (a.doneAt ?? a.updatedAt)),
    events,
    blocksToday: items.filter(isTask).flatMap((t) => t.blocks).filter((b) => b.at >= today).length,
    doneToday: tasks.filter((t) => t.status === 'done' && (t.doneAt ?? 0) >= today).length,
    ahead: [
      ...events.map((e) => ({ id: e.id, at: e.at, title: e.title, due: false })),
      ...priority.filter((t) => t.due && startOfDay(t.due) <= today).map((t) => ({ id: t.id, at: t.due!, title: t.title, due: true })),
    ].sort((a, b) => a.at - b.at),
  };
}

/** Picks what to do next: tasks that fit before the next fixed event, soonest deadline first. */
export function suggest(priority: Task[], events: FixedEvent[], now: number, skip = 0) {
  const gap = events[0] ? Math.floor((events[0].at - now) / MIN) : null;
  const byDue = (a: Task, b: Task) => (a.due ?? Infinity) - (b.due ?? Infinity) || a.createdAt - b.createdAt;
  const idle = priority.filter((t) => !t.run);
  const fits = (t: Task) => gap === null || minutesLeft(t) <= gap;
  const order = [...idle.filter(fits).sort((a, b) => (a.due === b.due ? a.createdAt - b.createdAt : byDue(a, b))), ...idle.filter((t) => !fits(t)).sort((a, b) => minutesLeft(a) - minutesLeft(b))];
  const task = order.length ? order[skip % order.length] : null;
  return { task, gap, next: events[0] ?? null, fits: task ? fits(task) : false, count: order.length };
}

/** Ends the running block and records it. Under a minute doesn't count as a block. */
export function stopRun(t: Task, now: number): Task {
  if (!t.run) return t;
  const min = Math.min(t.run.minutes, Math.round((now - t.run.startedAt) / MIN));
  return { ...t, run: null, blocks: min >= 1 ? [...t.blocks, { at: now, min }] : t.blocks };
}

export const dur = (m: number) => {
  const h = Math.floor(m / 60), r = Math.round(m % 60);
  return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`;
};
export const about = (t: Task) => `About ${minutesLeft(t) < 60 ? `${minutesLeft(t)} min` : dur(minutesLeft(t))}`;
export const clock = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const heading = (t: number) =>
  `${new Date(t).toLocaleDateString('en-GB', { weekday: 'long' })}, ${new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase()}`;
export function dueText(due: number, now: number) {
  const days = Math.round((startOfDay(due) - startOfDay(now)) / 86_400_000);
  if (due < now) return days === 0 ? `Was due ${clock(due)}` : 'Overdue';
  if (days === 0) return `Due ${clock(due)} today`;
  if (days === 1) return `Due ${clock(due)} tomorrow`;
  return `Due ${new Date(due).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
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
