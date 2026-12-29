import type { ScreenProps } from '../App';
import { about, dueText, MAX_PRIORITY, suggest } from '../logic';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { Sortable } from '../Sortable';
import { TaskRow } from '../TaskRow';

export function PriorityScreen({ v, now, a, go, openBell }: ScreenProps) {
  const next = suggest(v.priority, v.events, now);
  const n = v.priority.length, full = n >= MAX_PRIORITY;
  return <>
    <Header title="Priority" sub="Three at a time, no more." settings={openBell} add={() => a.setForm({ dest: 'priority' })} />
    <div className="slots" role="img" aria-label={`${n} of ${MAX_PRIORITY} slots used`}>{Array.from({ length: MAX_PRIORITY }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</div>
    <Sortable items={v.priority} onMove={a.move} render={(t, handle) => (
      <TaskRow t={t} now={now} a={a} handle={handle} strong={t.id === next.task?.id} bar
        meta={<>{t.due && <span className="warn">{dueText(t.due, now)}, </span>}{t.due ? about(t).toLowerCase() : about(t)}{t.id === next.task?.id && next.fits && next.next && `, fits before ${next.next.title}`}</>}>
        <button className="mini" aria-label={`Move to Stored: ${t.title}`} title="Move to Stored" onClick={() => a.toStored(t)}><Icon name="down" /></button>
      </TaskRow>
    )} />
    {!full && v.stored.length > 0 && <button className="dashed tall" onClick={() => go('stored')}><Icon name="up" />Pick one from Stored</button>}
    <p className="note">{full ? 'All three slots are full. Adding or starting another will ask which one moves to Stored. Nothing is ever deleted for you.'
      : `${MAX_PRIORITY - n} open slot${MAX_PRIORITY - n > 1 ? 's' : ''}. Tap a circle when a task is done, or its name to change it.`}</p>
  </>;
}
