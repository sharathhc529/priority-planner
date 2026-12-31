import { plain, Rich } from '../Rich';
import type { ReactNode } from 'react';
import type { Actions, ScreenProps } from '../App';
import type { Task } from '../types';
import { blockLeft, dur, minutesDone, progress, used } from '../logic';
import { Icon } from '../Icon';
import { Garden, plants } from '../Garden';
import { TaskRow } from '../TaskRow';

export function Running({ t, now, a }: { t: Task; now: number; a: Actions }) {
  const left = Math.ceil(blockLeft(t, now) / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const share = used(t, now) / (t.run!.minutes * 60_000), { n, bloomed } = plants(t, now);
  return (
    <section className="run" style={{ '--day': `${Math.round(Math.sin(Math.PI * Math.min(1, share)) * 100)}%`, '--dusk': `${Math.round(Math.max(0, share - 0.6) * 250)}%` } as object}>
      <div className="state">{left ? 'Growing' : 'Block finished'}</div>
      <button className="open" aria-label={`Open ${plain(t.title)}`} onClick={() => a.setForm({ task: t })}><h2><Rich text={t.title} /></h2></button>
      <div className="scene">
        <Garden t={t} now={now} share={share} over={!left} />
        <div className="time"><span>{left ? `left of ${t.run!.minutes} min` : `${t.run!.minutes} min done`}</span><b role="timer">{two(Math.floor(left / 60))}:{two(left % 60)}</b></div>
      </div>
      <div className="soil"><span>{bloomed} of {n} in bloom</span><span>Whole task {progress(t, now)}%</span></div>
      <div className="row">
        <button className="btn pale grow" onClick={() => a.pause(t)}>{left ? <><Icon name="pause" />Pause</> : 'Stop here'}</button>
        {[5, 15, 30].map((m) => <button key={m} className="btn line-btn plus" aria-label={`Add ${m} minutes`} onClick={() => a.more(t, m)}>+{m}</button>)}
      </div>
      <button className="btn line-btn full" onClick={() => a.done(t)}><Icon name="done" />Task is done</button>
    </section>
  );
}

export const Paused = ({ v, now, a, extra }: { v: ScreenProps['v']; now: number; a: Actions; extra?: (t: Task) => ReactNode }) => <>
  {v.paused.map((t) => <TaskRow key={t.id} t={t} now={now} a={a} bar meta={`Paused, ${dur(minutesDone(t))} of ${dur(t.minutes)} done`}>{extra?.(t)}</TaskRow>)}
</>;
