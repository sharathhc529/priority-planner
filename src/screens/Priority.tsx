import type { Actions, ScreenProps } from '../App';
import type { Task } from '../types';
import { about, dueText, isRunning, MAX_PRIORITY, startOfDay, suggest } from '../logic';
import { Icon } from '../Icon';
import { Progress } from '../Progress';
import { Sortable } from '../Sortable';

export const Check = ({ t, a, strong }: { t: Task; a: Actions; strong?: boolean }) =>
  <button className={`check ${strong ? 'strong' : ''}`} aria-label={`Mark done: ${t.title}`} onClick={() => a.done(t)}><i /></button>;

export function PriorityScreen({ v, now, a }: ScreenProps) {
  const next = suggest(v.priority, v.events, now);
  const n = v.priority.length, full = n >= MAX_PRIORITY;
  return <>
    <header><div><h1>Priority</h1><p>Three at a time. That is the whole rule.</p></div></header>
    <div className="slots" role="img" aria-label={`${n} of ${MAX_PRIORITY} slots used`}>{Array.from({ length: MAX_PRIORITY }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</div>
    <Sortable items={v.priority} onMove={a.move} render={(t, handle) => {
        const soon = t.due !== null && startOfDay(t.due) <= startOfDay(now);
        return (
          <div className="card line">
            {handle}<Check t={t} a={a} strong={t.id === next.task?.id} />
            <button className="title big grow" onClick={() => a.setForm({ task: t })}>{t.title}
              <small>{about(t)}{t.due && `, ${dueText(t.due, now).toLowerCase()}`}{t.id === next.task?.id && next.fits && next.next && `, fits before ${next.next.title}`}</small><Progress t={t} now={now} /></button>
            {isRunning(t) ? <span className="chip">Running</span> : soon ? <span className="chip due">Due</span> : t.id === next.task?.id && <span className="chip">Next</span>}
            <button className="mini" aria-label={`Move to Stored: ${t.title}`} onClick={() => a.toStored(t)}><Icon name="down" /></button>
          </div>
        );
      }} />
    <button className="dashed tall" onClick={() => a.setForm({ dest: 'priority' })}><Icon name="plus" />{full ? 'Add a fourth' : 'Add a task'}</button>
    <p className="note">{full ? 'All three slots are full. Adding another will ask which one moves to Stored. Nothing is ever deleted for you.'
      : `${MAX_PRIORITY - n} open slot${MAX_PRIORITY - n > 1 ? 's' : ''}. Tap a circle when a task is done.`}</p>
  </>;
}
