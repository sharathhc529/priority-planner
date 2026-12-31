import { plain, Rich } from '../Rich';
import { useState } from 'react';
import type { ScreenProps } from '../App';
import type { Kind, Task } from '../types';
import { age, dueText } from '../logic';
import { Icon } from '../Icon';
import { plannedText, sorted, useOrder } from '../order';
import { Sortable } from '../Sortable';
import { TagLine } from '../TagPicker';
import { TaskRow } from '../TaskRow';

export const KINDS: [Kind, string, string][] = [['idea', 'Idea', 'Ideas'], ['reminder', 'To do', 'To do'], ['someday', 'Someday', 'Someday']];

const FEW = 6;
/** Every other open task, right under Priority on Now. Anything with a date coming is marked. */
export function Waiting({ v, now, a, up }: Pick<ScreenProps, 'v' | 'now' | 'a'> & { up?: string }) {
  const [q, setQ] = useState(''), [kind, setKind] = useState<Kind | 'archive' | null>(null), [all, setAll] = useState(false), [look, setLook] = useState(false);
  const order = useOrder();
  const away = kind === 'archive', match = (t: Task) => plain(t.title).toLowerCase().includes(q.trim().toLowerCase());
  const shown = (away ? v.archive : sorted(v.stored, order).filter((t) => !kind || t.kind === kind)).filter(match), hidden = q.trim() && !away ? v.archive.filter(match).length : 0, list = all || q ? shown : shown.slice(0, FEW);
  return <section id="waiting" className="parked" aria-label="Other tasks">
    {v.stored.length + v.archive.length > 0 && <div className="sift"><div className="chips">
      <button aria-pressed={!kind} onClick={() => setKind(null)}>All</button>
      {KINDS.map(([k, , many]) => { const n = v.stored.filter((t) => t.kind === k).length; return n > 0 && <button key={k} aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}>{many} <small>{n}</small></button>; })}
        <button aria-pressed={away} onClick={() => setKind(away ? null : 'archive')}><Icon name="stored" />Archive {v.archive.length > 0 && <small>{v.archive.length}</small>}</button>
      </div>
      {v.stored.length + v.archive.length > 3 && <button className="mini" aria-label="Search these tasks" aria-expanded={look} onClick={() => { setLook(!look); setQ(''); }}><Icon name={look ? 'close' : 'search'} /></button>}
    </div>}
    {look && <input type="search" aria-label="Search these tasks" placeholder="Search your tasks" value={q} autoFocus onChange={(e) => setQ(e.target.value)} />}
    {away ? <div className="list">{list.map((t) => <div className="card line away" key={t.id}>
      <button className="title grow" onClick={() => a.setForm({ task: t })}><Rich text={t.title} /><small>{age(t.archived!, now) === 'today' ? 'Archived today' : `Archived ${age(t.archived!, now)} ago`}{t.due && `, ${dueText(t.due, now).toLowerCase()}`}</small><TagLine t={t} /></button>
      <button className="btn small" aria-label={`Bring back ${plain(t.title)}`} onClick={() => a.unarchive(t)}>Bring back</button></div>)}</div>
    : <Sortable items={list} onMove={a.move} fixed={order !== 'mine'} render={(t, handle) => { const soon = t.due && t.due - now < 2 * 86_400_000; return (
        <TaskRow t={t} now={now} a={a} handle={handle} mark={soon ? 'hot' : t.id === up ? 'up' : undefined} meta={<>{t.id === up && <span className="good">Up now, </span>}{t.due && <span className="warn">{dueText(t.due, now)}, </span>}{plannedText(t, order, now) || <>{KINDS.find(([k]) => k === t.kind)?.[1]}, {age(t.updatedAt, now)}</>}</>}>
          <button className="mini" aria-label={`Move to Priority: ${plain(t.title)}`} title="Move to Priority" onClick={() => a.toPriority(t)}><Icon name="up" /></button>
        </TaskRow>); }} />}
    {list.length < shown.length && <button className="dashed" onClick={() => setAll(true)}>Show all {shown.length}</button>}
    {hidden > 0 && <button className="link left" onClick={() => setKind('archive')}>{hidden} more in Archive</button>}
    {away && !q && <p className="hint left">{v.archive.length ? 'Not counted, planned or reminded about until you bring them back.' : 'Nothing here yet. Open a task and tap Archive to put it away until it matters.'}</p>}
    {!shown.length && !hidden && !(away && !q) && <p className="empty">{q || v.stored.length ? 'Nothing matches. Try another word, or tap All.' : 'Every task you have is in Priority.'}</p>}
  </section>;
}
