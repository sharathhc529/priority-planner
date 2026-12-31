import { useState } from 'react';
import { flushSync } from 'react-dom';
import type { ScreenProps } from '../App';
import { taken, useBusy, type GoogleCals } from '../busy';
import { MAX_PRIORITY } from '../logic';
import { nextFree, todo, useSplits } from '../todo';
import { Header } from '../Header';
import { Ahead } from './Ahead';
import { Month } from './Calendar';
import { Today } from './Todo';

const LOOKS = [['today', 'Today'], ['ahead', '30 days'], ['month', 'Month']] as const;
type Look = (typeof LOOKS)[number][0];
let last: Look = 'today';

/** To Do and Calendar in one place. Today's strip travels between the views, so it's clear where you are. */
export function PlannerScreen({ google, ...p }: ScreenProps & { google: GoogleCals }) {
  const { v, now, a, openBell } = p;
  const [look, setLook] = useState<Look>(() => (location.hash === '#calendar' ? 'ahead' : last)), [day, setDay] = useState<number | null>(null);
  const g = useBusy(google), split = useSplits(), d = todo(v, taken(g.accounts), now, split);
  const turn = (l: Look, to?: () => void) => {
    if (l === look) return to?.();
    const page = document.documentElement, at = (x: Look) => LOOKS.findIndex(([k]) => k === x);
    const change = () => { flushSync(() => { last = l; setLook(l); }); to?.(); };
    page.dataset.turn = at(l) > at(look) ? 'on' : 'back';
    const end = () => { delete page.dataset.turn; };
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion:reduce)').matches) { change(); return end(); }
    document.startViewTransition(change).finished.then(end, end);
  };
  const add = (x: number | null) => a.setForm({ dest: v.priority.length < MAX_PRIORITY ? 'priority' : 'stored', at: x ?? undefined });
  const left = d.rows.filter((r) => r.t).length + d.late.length + (v.running ? 1 : 0);
  return <>
    <Header icon="todo" title="To Do" sub={look === 'today' ? `${d.doneToday.length} done today, ${left} to go` : look === 'ahead' ? 'What fills your next 30 days' : 'Everything with a date'} settings={openBell}
      what={look === 'today' ? 'Add a task' : 'Add an event'} add={() => (look === 'today' ? add(nextFree(15, now, d.busy)) : a.setPlan(look === 'month' && day ? { day } : {}))} />
    <div className="seg looks" role="group" aria-label="View">{LOOKS.map(([k, name]) => <button key={k} aria-pressed={look === k} onClick={() => turn(k)}>{name}</button>)}</div>
    <div className="planview">
      {look === 'today' ? <Today {...p} g={g} d={d} add={add} wider={() => turn('ahead')} /> : look === 'ahead' ? <Ahead {...p} g={g} openSettings={openBell} /> : <Month {...p} pick={setDay} />}
    </div>
  </>;
}
