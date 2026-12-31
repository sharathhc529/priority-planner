import { useSyncExternalStore } from 'react';
import { clock, dayText, startOfDay } from './logic';
import type { Task } from './types';

export type Order = 'mine' | 'soon' | 'late';
const KEY = 'now.order';
const NAMES: [Order, string][] = [['mine', 'My order'], ['soon', 'Due: soonest'], ['late', 'Due: latest']];
let kept: Order | null = null;
const read = (): Order => { try { const o = localStorage.getItem(KEY); return o === 'soon' || o === 'late' ? o : 'mine'; } catch { return 'mine'; } };
const watching = new Set<() => void>();
const set = (o: Order) => { kept = o; try { localStorage.setItem(KEY, o); } catch { /* lasts for this visit */ } watching.forEach((f) => f()); };
/** How the lists on Now are sorted, on this device. The dragged order is never changed by it. */
export const useOrder = () => useSyncExternalStore((f) => { watching.add(f); return () => { watching.delete(f); }; }, () => (kept ??= read()));

/** The date a task is sorted by: its deadline, or the day it is planned for. */
const date = (t: Task) => t.due ?? t.at ?? null;
/** Tasks with no date always come last, in the dragged order. */
export const sorted = (l: Task[], o: Order) => (o === 'mine' ? l : [...l].sort((a, b) => { const x = date(a), y = date(b); return x === null || y === null ? Number(x === null) - Number(y === null) : o === 'soon' ? x - y : y - x; }));
/** Says the planned day while sorting by date, so the order makes sense. */
export const plannedText = (t: Task, o: Order, now: number) => (o === 'mine' || t.due || !t.at ? '' : `Planned ${startOfDay(t.at) === startOfDay(now) ? clock(t.at) : dayText(t.at, now)}`);

export function OrderPicker() {
  const o = useOrder();
  return <select className="order" aria-label="Sort tasks" value={o} onChange={(e) => set(e.target.value as Order)}>{NAMES.map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select>;
}
