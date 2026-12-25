import { useState } from 'react';
import type { ScreenProps } from '../App';
import type { Kind } from '../types';
import { age, dueText, MAX_PRIORITY } from '../logic';
import { Icon } from '../Icon';
import { Sortable } from '../Sortable';

export const KINDS: [Kind, string, string][] = [['idea', 'Idea', 'Ideas'], ['reminder', 'Reminder', 'Reminders'], ['someday', 'Someday', 'Someday']];

export function StoredScreen({ v, now, a, openData }: ScreenProps & { openData: () => void }) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind | null>(null);
  const shown = v.stored.filter((t) => (!kind || t.kind === kind) && t.title.toLowerCase().includes(q.trim().toLowerCase()));
  return <>
    <header>
      <div><h1>Stored</h1><p>Out of your head, safe, not today's job.</p></div>
      <button className="add" aria-label="Add a task" onClick={() => a.setForm({ dest: 'stored' })}><Icon name="plus" /><span>Add a task</span></button>
    </header>
    <input type="search" aria-label="Search stored" placeholder="Search stored" value={q} onChange={(e) => setQ(e.target.value)} />
    <div className="chips">
      <button aria-pressed={!kind} onClick={() => setKind(null)}>All</button>
      {KINDS.map(([k, , many]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{many}</button>)}
    </div>
    <Sortable items={shown} onMove={a.move} render={(t, handle) => (
        <div className="card line">
          {handle}
          <button className="title grow" onClick={() => a.setForm({ task: t })}>{t.title}
            <small>{KINDS.find(([k]) => k === t.kind)?.[1]}, {age(t.updatedAt, now)}{t.due && `, ${dueText(t.due, now).toLowerCase()}`}</small></button>
          <button className="btn square small" aria-label={`Move to Priority: ${t.title}`} onClick={() => a.save({ ...t, status: 'priority' })}><Icon name="up" /></button>
        </div>
      )} />
    {!shown.length && <p className="empty">{v.stored.length ? 'Nothing matches.' : 'Nothing parked. Anything that is not for today can wait here.'}</p>}
    {v.priority.length >= MAX_PRIORITY && <p className="note">Priority is full, so moving one up will ask which of the three steps aside.</p>}
    <button className="link left phone" onClick={openData}>Google Drive, backup and deleted tasks</button>
  </>;
}
