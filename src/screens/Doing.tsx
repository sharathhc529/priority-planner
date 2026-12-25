import type { Actions, ScreenProps } from '../App';
import type { Task } from '../types';
import { blockLeft, dur, minutesDone } from '../logic';
import { Progress } from '../Progress';
import { Icon } from '../Icon';

export function Running({ t, now, a }: { t: Task; now: number; a: Actions }) {
  const total = t.run!.minutes * 60, left = Math.ceil(blockLeft(t, now) / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  return (
    <section className="run">
      <div className="state">{left ? 'Running' : 'Block finished'}</div>
      <h2>{t.title}</h2>
      <div className="time"><b role="timer">{two(Math.floor(left / 60))}:{two(left % 60)}</b><span>left of {t.run!.minutes}</span></div>
      <div className="bar"><i style={{ width: `${100 - (left / total) * 100}%` }} /></div>
      <div className="row">
        <button className="btn pale grow" onClick={() => a.pause(t)}>{left ? <><Icon name="pause" />Pause</> : 'Stop here'}</button>
        {[5, 15, 30].map((m) => <button key={m} className="btn line-btn plus" aria-label={`Add ${m} minutes`} onClick={() => a.more(t, m)}>+{m}</button>)}
      </div>
      <div className="whole"><span>Whole task</span><Progress t={t} now={now} /></div>
      <button className="btn line-btn full" onClick={() => a.done(t)}>Task is done</button>
    </section>
  );
}

export function DoingScreen({ v, now, a, go }: ScreenProps) {
  return <>
    <header><div><h1>Doing</h1><p>One thing. You can stop when it ends.</p></div></header>
    {v.running ? <>
      <Running t={v.running} now={now} a={a} />
      <p className="note">Pause keeps the time you have left, and Resume carries on from there. The + buttons add minutes to this block.</p>
    </> : (
      <section className="card hero"><h2>Nothing running</h2><p>Pick one task and give it 15 minutes.</p>
        <div className="row"><button className="btn green grow" onClick={() => go('now')}>See what fits now</button></div></section>
    )}
    {v.paused.length > 0 && <section>
      <h3>Paused</h3>
      <div className="list">{v.paused.map((t) => (
        <div className="card line" key={t.id}><Icon name="pause" /><span className="grow">{t.title}<Progress t={t} now={now} /></span><small>{t.run ? `${Math.ceil(blockLeft(t, now) / 60_000)}m left` : `${dur(minutesDone(t))} of ${dur(t.minutes)}`}</small>
          <button className="btn small" aria-label={`Resume ${t.title}`} onClick={() => a.start(t)}>Resume</button></div>
      ))}</div>
    </section>}
    <section className="card line count"><b>{v.blocksToday}</b>
      <div className="grow"><strong>block{v.blocksToday !== 1 && 's'} finished today</strong><small>Two or three a day is the target</small></div>
      {v.doneToday > 0 && <button className="link" onClick={() => go('done')}>{v.doneToday} task{v.doneToday > 1 && 's'} done</button>}
    </section>
  </>;
}
