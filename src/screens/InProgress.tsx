import { plain, Rich } from '../Rich';
import type { ReactNode } from 'react';
import type { Actions, ScreenProps } from '../App';
import type { Task } from '../types';
import { blockLeft, dur, minutesDone } from '../logic';
import { Icon } from '../Icon';
import { Progress } from '../Progress';
import { TaskRow } from '../TaskRow';

export function Running({ t, now, a }: { t: Task; now: number; a: Actions }) {
  const total = t.run!.minutes * 60, left = Math.ceil(blockLeft(t, now) / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  return (
    <section className="run">
      <div className="state">{left ? 'Running' : 'Block finished'}</div>
      <button className="open" aria-label={`Open ${plain(t.title)}`} onClick={() => a.setForm({ task: t })}><h2><Rich text={t.title} /></h2></button>
      <div className="time"><b role="timer">{two(Math.floor(left / 60))}:{two(left % 60)}</b><span>left of {t.run!.minutes}</span></div>
      <div className="bar"><i style={{ width: `${100 - (left / total) * 100}%` }} /></div>
      <div className="row">
        <button className="btn pale grow" onClick={() => a.pause(t)}>{left ? <><Icon name="pause" />Pause</> : 'Stop here'}</button>
        {[5, 15, 30].map((m) => <button key={m} className="btn line-btn plus" aria-label={`Add ${m} minutes`} onClick={() => a.more(t, m)}>+{m}</button>)}
      </div>
      <div className="whole"><span>Whole task</span><Progress t={t} now={now} /></div>
      <button className="btn line-btn full" onClick={() => a.done(t)}><Icon name="done" />Task is done</button>
    </section>
  );
}

export const Paused = ({ v, now, a, extra }: { v: ScreenProps['v']; now: number; a: Actions; extra?: (t: Task) => ReactNode }) => <>
  {v.paused.map((t) => <TaskRow key={t.id} t={t} now={now} a={a} bar meta={`Paused, ${dur(minutesDone(t))} of ${dur(t.minutes)} done`}>{extra?.(t)}</TaskRow>)}
</>;
