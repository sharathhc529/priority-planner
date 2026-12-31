import { plain } from '../Rich';
import { useState } from 'react';
import type { ScreenProps } from '../App';
import type { Kind } from '../types';
import { age, dueText, MAX_PRIORITY } from '../logic';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { Sortable } from '../Sortable';
import { TaskRow } from '../TaskRow';

export const KINDS: [Kind, string, string][] = [['idea', 'Idea', 'Ideas'], ['reminder', 'To do', 'To do'], ['someday', 'Someday', 'Someday']];

export function StoredScreen({ v, now, a, openBell }: ScreenProps) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind | null>(null);
  const shown = v.stored.filter((t) => (!kind || t.kind === kind) && plain(t.title).toLowerCase().includes(q.trim().toLowerCase()));
  return <>
    <Header icon="stored" title="Parked" sub="Safe here, not today's job." settings={openBell} add={() => a.setForm({ dest: 'stored' })} />
    <input type="search" aria-label="Search parked" placeholder="Search stored" value={q} onChange={(e) => setQ(e.target.value)} />
    <div className="chips">
      <button aria-pressed={!kind} onClick={() => setKind(null)}>All</button>
      {KINDS.map(([k, , many]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{many}</button>)}
    </div>
    <Sortable items={shown} onMove={a.move} render={(t, handle) => (
        <TaskRow t={t} now={now} a={a} handle={handle} meta={<>{t.due && <span className="warn">{dueText(t.due, now)}, </span>}{KINDS.find(([k]) => k === t.kind)?.[1]}, {age(t.updatedAt, now)}</>}>
          <button className="mini" aria-label={`Move to Priority: ${plain(t.title)}`} title="Move to Priority" onClick={() => a.toPriority(t)}><Icon name="up" /></button>
        </TaskRow>
      )} />
    {!shown.length && <p className="empty">{v.stored.length ? 'Nothing matches. Try another word, or tap All.' : 'Nothing parked. Anything that is not for today can wait here.'}</p>}
    {v.priority.length >= MAX_PRIORITY && <p className="note">Priority is full, so starting or moving one up will ask which of the three steps aside.</p>}
  </>;
}
