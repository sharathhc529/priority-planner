import { useState } from 'react';
import { plain, Rich } from '../Rich';
import type { Actions, ScreenProps } from '../App';
import type { Task } from '../types';
import { dur, minutesDone } from '../logic';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';

const OPTIONS = [15, 30, 45, 60, 90, 120], MOST = 480;

/** Asked when a task starts, as that is when the answer is known. One tap picks a length and starts. */
export function LengthSheet({ t, v, now, a }: { t: Task; v: ScreenProps['v']; now: number; a: Actions }) {
  const [own, setOwn] = useState(''), n = Number(own), ok = Number.isInteger(n) && n >= 1 && n <= MOST;
  const close = () => a.setLength(null), done = minutesDone(t), last = done || t.run ? t.minutes : 0;
  const next = v.events[0], gap = next ? Math.floor((next.at - now) / 60_000) : 0;
  return (
    <Sheet label="How long will you work on it?" close={close}>
      <div className="top"><button type="button" className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b className="grow"><Rich text={t.title} /></b></div>
      <h2>How long this time?</h2>
      <p>{gap >= 1 ? `You have ${dur(gap)} until ${plain(next.title)}.` : 'Tap one to start. You can add more while it runs.'}{done > 0 && ` Worked ${dur(done)} so far.`}</p>
      <div className="lengths">{OPTIONS.map((m) => <button type="button" key={m} className={`btn ${m === last ? 'green' : ''}`} onClick={() => a.startFor(t, m)}><b>{dur(m)}</b>{m === last && <small>Last time</small>}</button>)}</div>
      <form className="addtag" onSubmit={(e) => { e.preventDefault(); if (ok) a.startFor(t, n); }}>
        <input type="number" inputMode="numeric" min={1} max={MOST} aria-label="Your own number of minutes" placeholder="Your own, in minutes" value={own} onChange={(e) => setOwn(e.target.value)} />
        <button className="btn green" disabled={!ok}>Start</button>
      </form>
    </Sheet>
  );
}
