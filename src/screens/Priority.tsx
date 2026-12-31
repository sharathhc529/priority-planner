import { plain } from '../Rich';
import type { ScreenProps } from '../App';
import type { Task } from '../types';
import { about, dueText, MAX_PRIORITY, suggest } from '../logic';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { Sortable } from '../Sortable';
import { TaskRow } from '../TaskRow';
import { Paused, Running } from './InProgress';

export function PriorityScreen({ v, now, a, go, openBell }: ScreenProps) {
  const idle = v.priority.filter((t) => t !== v.running && !v.paused.includes(t));
  const next = suggest(idle, v.events, now);
  const n = v.priority.length, full = n >= MAX_PRIORITY;
  const down = (t: Task) => <button className="mini" aria-label={`Move to Parked: ${plain(t.title)}`} title="Move to Parked" onClick={() => a.toStored(t)}><Icon name="down" /></button>;
  return <>
    <Header icon="priority" title="Priority" sub="Three at a time, no more." settings={openBell} add={() => a.setForm({ dest: 'priority' })} />
    <div className="slots" role="img" aria-label={`${n} of ${MAX_PRIORITY} slots used, ${v.inProgress} in progress`}>{Array.from({ length: MAX_PRIORITY }, (_, i) => <i key={i} className={i < v.inProgress ? 'on' : i < n ? 'half' : ''} />)}</div>
    {v.inProgress > 0 && <section>
      <h3>In progress <small>{v.inProgress}</small></h3>
      <div className="list">{v.running && <Running t={v.running} now={now} a={a} />}<Paused v={v} now={now} a={a} extra={down} /></div>
    </section>}
    {idle.length > 0 && <section>
      <h3>Not started <small>{idle.length}</small></h3>
      <Sortable items={idle} onMove={a.move} render={(t, handle) => (
        <TaskRow t={t} now={now} a={a} handle={handle} strong={t.id === next.task?.id}
          meta={<>{t.due && <span className="warn">{dueText(t.due, now)}, </span>}{t.due ? about(t).toLowerCase() : about(t)}{t.id === next.task?.id && next.fits && next.next && `, fits before ${plain(next.next.title)}`}</>}>{down(t)}</TaskRow>
      )} />
    </section>}
    {!full && <div className="list">
      {v.stored.length > 0 && <button className="dashed tall" onClick={() => go('stored')}><Icon name="up" />Pick one from Parked</button>}
      {!v.stored.length && <button className="dashed tall" onClick={() => a.setForm({ dest: 'priority' })}><Icon name="plus" />Add a task</button>}
    </div>}
    <p className="note">{full ? 'All three slots are full. Adding or starting another will ask which one moves to Parked. Nothing is ever deleted for you.'
      : `${MAX_PRIORITY - n} open slot${MAX_PRIORITY - n > 1 ? 's' : ''}. Press play to start a 15-minute block, and it shows here as in progress.`}</p>
  </>;
}
