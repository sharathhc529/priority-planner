import { plain as words, Rich } from './Rich';
import type { ReactNode } from 'react';
import type { Actions } from './App';
import type { Task } from './types';
import { blockLeft, isRunning } from './logic';
import { Icon } from './Icon';
import { TagLine } from './TagPicker';
import { Progress } from './Progress';

export const Check = ({ t, a, strong }: { t: Task; a: Actions; strong?: boolean }) =>
  <button className={`check ${strong ? 'strong' : ''}`} aria-label={`Mark done: ${words(t.title)}`} onClick={() => a.done(t)}><i /></button>;

/** Every open task looks and works the same on every tab: circle to finish, name to open, button to start. */
export function TaskRow({ t, now, a, handle, meta, strong, bar, plain, mark, children }: { mark?: 'hot' | 'up'; t: Task; now: number; a: Actions; handle?: ReactNode; meta?: ReactNode; strong?: boolean; bar?: boolean; plain?: boolean; children?: ReactNode }) {
  const left = t.run && !isRunning(t) ? Math.ceil(blockLeft(t, now) / 60_000) : 0;
  return (
    <div className={`card line ${mark ?? ''}`}>
      {handle}<Check t={t} a={a} strong={strong} />
      <button className="title grow" onClick={() => a.setForm({ task: t })}><Rich text={t.title} />{meta && <small>{meta}</small>}{!plain && <TagLine t={t} />}{bar && <Progress t={t} now={now} />}</button>
      {isRunning(t) ? <button className="btn small running" aria-label={`Show the timer for ${words(t.title)}`} onClick={() => a.show('priority')}>Running</button>
        : left ? <button className="btn small resume" aria-label={`Resume ${words(t.title)}`} onClick={() => a.start(t)}><Icon name="play" />{left}m left</button>
        : <button className="btn square small" aria-label={`Start ${words(t.title)}`} title="Start 15 minutes" onClick={() => a.start(t)}><Icon name="play" /></button>}
      {children}
    </div>
  );
}

/** Everything that can be done with a task. `get` gives it with any edits, `after` closes the panel. */
export function TaskActions({ t, a, after, get = () => t }: { t: Task; a: Actions; after: () => void; get?: () => Task }) {
  const run = (f: (t: Task) => void) => () => { const task = get(); after(); f(task); };
  if (t.status === 'done') return (
    <div className="acts two">
      <button type="button" onClick={run(a.toPriority)}><Icon name="up" />Back to Priority</button>
      <button type="button" onClick={run(a.restore)}><Icon name="stored" />Back to Parked</button>
    </div>
  );
  return (
    <div className="acts">
      {isRunning(t) ? <button type="button" className="main" onClick={run(a.pause)}><Icon name="pause" />Pause</button>
        : <button type="button" className="main" onClick={run(a.start)}><Icon name="play" />{t.run ? 'Resume' : 'Start'}</button>}
      <button type="button" onClick={run(a.done)}><Icon name="done" />Done</button>
      {t.status === 'priority' ? <button type="button" onClick={run(a.toStored)}><Icon name="down" />To Parked</button>
        : <button type="button" onClick={run(a.toPriority)}><Icon name="up" />To Priority</button>}
    </div>
  );
}
