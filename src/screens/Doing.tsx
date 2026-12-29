import type { Actions, ScreenProps } from '../App';
import type { Task } from '../types';
import { about, blockLeft, dueText, dur, minutesDone } from '../logic';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { Progress } from '../Progress';
import { TaskRow } from '../TaskRow';

export function Running({ t, now, a }: { t: Task; now: number; a: Actions }) {
  const total = t.run!.minutes * 60, left = Math.ceil(blockLeft(t, now) / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  return (
    <section className="run">
      <div className="state">{left ? 'Running' : 'Block finished'}</div>
      <button className="open" aria-label={`Open ${t.title}`} onClick={() => a.setForm({ task: t })}><h2>{t.title}</h2></button>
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

export const Paused = ({ v, now, a }: { v: ScreenProps['v']; now: number; a: Actions }) => <>
  {v.paused.map((t) => <TaskRow key={t.id} t={t} now={now} a={a} bar meta={`${dur(minutesDone(t))} of ${dur(t.minutes)} done`} />)}
</>;

export function DoingScreen({ v, now, a, go, openBell }: ScreenProps) {
  // With nothing under way, this offers something to start.
  const idle = v.priority.filter((t) => t.id !== v.running?.id && !v.paused.includes(t));
  const pick = idle.length ? idle : v.paused.length ? [] : v.stored.slice(0, 3);
  return <>
    <Header title="Doing" sub="One thing. You can stop when it ends." settings={openBell} add={() => a.setForm({ dest: 'priority' })} />
    {v.running && <Running t={v.running} now={now} a={a} />}
    {v.paused.length > 0 && <section>
      <h3>Paused</h3>
      <div className="list"><Paused v={v} now={now} a={a} /></div>
    </section>}
    {!v.running && pick.length > 0 && <section>
      <h3>{v.paused.length ? 'Or start another' : 'Pick one to start'}</h3>
      <div className="list">{pick.map((t) => <TaskRow key={t.id} t={t} now={now} a={a} meta={t.due ? <span className="warn">{dueText(t.due, now)}</span> : about(t)} />)}</div>
    </section>}
    {!v.running && !v.paused.length && !pick.length && <section className="card hero">
      <h2>Nothing to start yet</h2><p>Add one small thing, then press play.</p>
      <div className="row"><button className="btn green grow" onClick={() => a.setForm({ dest: 'priority' })}><Icon name="plus" />Add a task</button></div>
    </section>}
    <section className="card line count"><b>{v.blocksToday}</b>
      <div className="grow"><strong>block{v.blocksToday !== 1 && 's'} finished today</strong><small>Two or three a day is the target</small></div>
      {v.doneToday > 0 && <button className="link" onClick={() => go('done')}>{v.doneToday} task{v.doneToday > 1 && 's'} done</button>}
    </section>
  </>;
}
