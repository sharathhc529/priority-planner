import { useRef, useState } from 'react';
import type { Actions, ScreenProps } from '../App';
import type { Note } from '../types';
import { Board } from '../Board';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { COLOURS, daysLeft, NOTE_DAYS, NOTE_MAX, newNote, shadeOf, SOON, split, whole, type Colour } from '../note';
import { plain, Rich } from '../Rich';
import { Sheet } from '../Sheet';

const left = (n: number) => (n <= 1 ? 'Deleted within a day' : `Deleted in ${n} days`);
const Dots = ({ on, pick }: { on: string; pick: (c: Colour) => void }) => <div className="dots" role="group" aria-label="Colour">{(Object.keys(COLOURS) as Colour[]).map((c) => <button type="button" key={c} aria-pressed={on === c} aria-label={COLOURS[c][0]} title={COLOURS[c][0]} style={{ background: COLOURS[c][1] }} onClick={() => pick(c)} />)}</div>;

function NoteSheet({ n, now, a, close }: { n: Note; now: number; a: Actions; close: () => void }) {
  const [text, setText] = useState(whole(n)), [colour, setColour] = useState(n.colour ?? 'paper');
  const changed = text.trim() !== whole(n) || colour !== (n.colour ?? 'paper'), days = daysLeft(n, now);
  const next = (): Note => (changed ? { ...n, ...split(text), colour, kept: Date.now() } : n);
  // Closing keeps what was typed, as a notebook would. An emptied note is left as it was.
  const leave = () => { if (changed && text.trim()) a.put(next()); close(); };
  const grow = (kind: 'task' | 'event' | 'remind') => { const x = next(); if (changed && text.trim()) a.put(x); close(); a.growNote(x, kind); };
  return (
    <Sheet label="Note" close={leave}>
      <div className="top"><button className="mini" aria-label="Close" onClick={leave}><Icon name="close" /></button><b className="grow">Note</b><Dots on={colour} pick={setColour} /></div>
      <textarea className="notebox" aria-label="Note" value={text} maxLength={NOTE_MAX} rows={8} style={{ background: shadeOf(colour) }} onChange={(e) => setText(e.target.value)} />
      <p className={days <= SOON ? 'warn' : ''}>{left(days)}. {changed ? 'Saving starts a new month.' : <button className="link" onClick={() => { a.keepNote(n); close(); }}>Keep it another {NOTE_DAYS} days</button>}</p>
      <div className="lab">Ready to act on it? Turn it into</div>
      <div className="acts"><button onClick={() => grow('task')}><Icon name="todo" />A task</button><button onClick={() => grow('event')}><Icon name="calendar" />An event</button><button onClick={() => grow('remind')}><Icon name="remind" />A reminder</button></div>
      <div className="row savebar"><button className="btn danger" onClick={() => { close(); a.remove(n); }}>Delete</button><button className="btn dark grow" disabled={!text.trim()} onClick={leave}>{changed ? 'Save' : 'Close'}</button></div>
    </Sheet>
  );
}

/** A wall for thoughts that aren't tasks yet. */
export function NotesScreen({ v, now, a, openBell }: ScreenProps) {
  const [text, setText] = useState(''), [colour, setColour] = useState<Colour>('paper'), [q, setQ] = useState(''), [open, setOpen] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null), n = v.notes.find((x) => x.id === open), word = q.trim().toLowerCase();
  const shown = v.notes.filter((x) => !word || plain(whole(x)).toLowerCase().includes(word)), going = v.notes.filter((x) => daysLeft(x, now) <= SOON);
  const save = () => { if (!text.trim()) return; a.put(newNote(text, colour)); setText(''); setColour('paper'); box.current?.focus(); };
  return <>
    <Header icon="notes" title="Notes" sub="Thoughts that aren’t tasks yet" settings={openBell} />
    <div className="monthnote"><Icon name="now" /><p><b>Notes are deleted after a month.</b> The {NOTE_DAYS} days start again whenever you edit one or tap Keep.</p></div>
    <div className="card jot" style={{ background: shadeOf(colour) }}>
      <textarea ref={box} aria-label="New note" placeholder="Jot something down…" value={text} maxLength={NOTE_MAX} rows={text ? Math.min(9, Math.max(3, text.split('\n').length + 1)) : 1} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save(); }} />
      {text && <div className="jotbar"><Dots on={colour} pick={setColour} /><button className="btn green small" disabled={!text.trim()} onClick={save}>Save</button></div>}
    </div>
    {going.length > 0 && !word && <section className="going"><h3><span className="warn">Going soon</span><button className="link" onClick={() => a.keepNote(...going)}>Keep {going.length > 1 ? 'them all' : 'it'}</button></h3><p>{going.length} note{going.length > 1 ? 's' : ''} will be deleted within {SOON} days.</p></section>}
    {v.notes.length > 5 && <input type="search" aria-label="Search notes" placeholder="Search notes" value={q} onChange={(e) => setQ(e.target.value)} />}
    <Board items={shown} onMove={a.move} render={(x) => { const days = daysLeft(x, now), soon = days <= SOON; return (
      <div className={`note-card ${soon ? 'soon' : ''}`} style={{ background: shadeOf(x.colour) }}>
        <button className="words" onClick={() => setOpen(x.id)}><span className={x.text ? 'head' : ''}><Rich text={x.title} /></span>{x.text && <span className="text">{x.text.split('\n').map((l, i) => <span key={i} className="para"><Rich text={l || ' '} /></span>)}</span>}</button>
        <div className="foot"><small className={soon ? 'warn' : ''}>{soon ? left(days) : `${days} days left`}</small>{soon && <button data-still className="link" aria-label={`Keep ${plain(x.title)}`} onClick={() => a.keepNote(x)}>Keep</button>}</div>
      </div>); }} />
    {v.notes.length > 1 && !word && <p className="hint">Hold a note and drag it to move it.</p>}
    {!shown.length && <p className="empty">{word ? 'Nothing matches.' : 'Nothing here yet. Write a half-formed idea above, and turn it into a task when it’s ready.'}</p>}
    {n && <NoteSheet key={n.id} n={n} now={now} a={a} close={() => setOpen(null)} />}
  </>;
}
