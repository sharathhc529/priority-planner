import type { Actions } from './App';
import { slotsOn } from './slots';

export type Make = 'task' | 'event' | 'remind' | 'slots';
const KINDS: [Make, string][] = [['task', 'Task'], ['event', 'Event'], ['remind', 'Reminder'], ['slots', 'Appointments']];

/** What to add. The words typed so far come along when it's switched. */
export function KindTabs({ on, title, a }: { on: Make; title: string; a: Actions }) {
  return <div className="kinds" role="group" aria-label="What to add">{KINDS.filter(([k]) => k !== 'slots' || slotsOn()).map(([k, name]) => <button type="button" key={k} aria-pressed={on === k} onClick={() => k !== on && a.make(k, title)}>{name}</button>)}</div>;
}
