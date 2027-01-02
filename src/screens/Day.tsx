import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ScreenProps } from '../App';
import type { Day, Note, Task } from '../types';
import { dayFor, planText, readHabits, readPlan, shift, SHOULDS, week } from '../day';
import { newTask, pickUp, startOfDay } from '../logic';
import { newNote } from '../note';
import { limit } from '../limit';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { plain, Rich } from '../Rich';
import { Sheet } from '../Sheet';
import { TaskRow } from '../TaskRow';

const fullDate = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** One line of writing. It saves itself shortly after the typing stops, and on leaving. */
function Line({ value, label, placeholder, save }: { value: string; label: string; placeholder: string; save: (v: string) => void }) {
  const [text, setText] = useState(value), last = useRef({ text, value, save }), timer = useRef(0);
  const typing = useRef(false);
  last.current = { text, value, save };
  // Another device may have changed it, but never under someone's fingers.
  useEffect(() => { if (!typing.current) setText(value); }, [value]);
  const keep = () => { clearTimeout(timer.current); typing.current = false; const l = last.current; if (l.text.trim() !== l.value) l.save(l.text.trim()); };
  useEffect(() => () => keep(), []);
  return <input aria-label={label} placeholder={placeholder} value={text} maxLength={200} onBlur={keep} onChange={(e) => { typing.current = true; setText(e.target.value); clearTimeout(timer.current); timer.current = window.setTimeout(keep, 900); }} />;
}

/** Chooses a task for the day: one already on the list, or a new one. */
function PickSheet({ what, list, now, add, pick, close }: { what: string; list: { t: Task; why: string }[]; now: number; add: (title: string) => void; pick: (t: Task) => void; close: () => void }) {
  const [text, setText] = useState(''), word = text.trim().toLowerCase();
  const shown = list.filter((p) => !word || plain(p.t.title).toLowerCase().includes(word));
  return (
    <Sheet label={what} close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>{what}</b></div>
      <form className="newtag" onSubmit={(e) => { e.preventDefault(); if (word) add(text.trim()); }}><input aria-label="Find a task, or write a new one" placeholder="Find a task, or write a new one" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} /><button className="btn green small" disabled={!word}>Add new</button></form>
      <div className="list">{shown.map((p) => <button key={p.t.id} className="card daypick" onClick={() => pick(p.t)}><b><Rich text={p.t.title} /></b><small className={p.t.due && p.t.due < now ? 'warn' : ''}>{p.why}</small></button>)}</div>
      {!shown.length && <p className="empty">{word ? 'No open task matches. Add it as a new one.' : 'No open tasks. Write one above.'}</p>}
    </Sheet>
  );
}

function SetupSheet({ d, save, close }: { d: Day; save: (c: Partial<Day>) => void; close: () => void }) {
  const [habits, setHabits] = useState(d.habits.join('\n')), [plan, setPlan] = useState(planText(d.plan));
  const list = readHabits(habits);
  return (
    <Sheet label="Habits and time plan" close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>Habits and time plan</b></div>
      <label className="lab" htmlFor="day-habits">Habits, one on each line, up to 6</label>
      <textarea id="day-habits" rows={4} value={habits} onChange={(e) => setHabits(e.target.value)} />
      <label className="lab" htmlFor="day-plan">Time plan, such as “9:30–11: Must-do”</label>
      <textarea id="day-plan" rows={8} value={plan} onChange={(e) => setPlan(e.target.value)} />
      <p>New days start with these too.</p>
      <div className="row savebar"><button className="btn dark grow" disabled={!list.length} onClick={() => { save({ habits: list, ticked: d.ticked.filter((h) => list.includes(h)), plan: readPlan(plan) }); close(); }}>Save</button></div>
    </Sheet>
  );
}

const Tick = ({ on, label, small, toggle }: { on: boolean; label: string; small?: string; toggle: () => void }) =>
  <label className="pick tickline"><input type="checkbox" checked={on} onChange={toggle} /><span><b>{label}</b>{small && <small>{small}</small>}</span></label>;

/** The A4 page. It is only ever seen on paper: what is already chosen is printed, and the rest is left as lines to write on. */
function Paper({ d, t, must, shoulds, notes }: { d: Day; t: number; must?: Task; shoulds: (Task | undefined)[]; notes: Note[] }) {
  const box = (on?: boolean) => <i className="box">{on ? '✓' : ''}</i>;
  const task = (x?: Task) => <div className="write">{box(x?.status === 'done')}<span>{x && plain(x.title)}</span></div>;
  return createPortal(
    <div className="paper" aria-hidden="true">
      <div className="ptop"><b className="ph1">My day</b><span>{fullDate(t)}</span></div>
      <div className="pmust"><div className="ptop"><b className="ph2">1 must-do</b><span>If only this gets done, the day counts.</span></div>{task(must)}<div className="write"><em>First 15-minute step</em><span>{d.step}</span></div></div>
      <div><b className="ph2">{SHOULDS} should-dos</b><div className="p2">{shoulds.map((x, n) => <div key={n}>{task(x)}</div>)}</div></div>
      <div className="p2 pfill">
        <div className="pcol"><b className="ph2 prule">Time plan</b>{d.plan.map((r, n) => <div className="prow" key={n}><b>{r.at}</b><span>{r.text}</span></div>)}</div>
        <div className="pcol"><b className="ph2 prule">Capture</b>{Array.from({ length: 12 }, (_, n) => <div className="prow one" key={n}><span>{notes[n] && plain(notes[n].title)}</span></div>)}</div>
      </div>
      <div className="p2">
        <div><b className="ph2">Daily ticks</b>{d.habits.map((h) => <p key={h}>{box(d.ticked.includes(h))}{h}</p>)}</div>
        <div><b className="ph2">Before closing the laptop</b><p>{box()}Each capture: do, date or drop</p><p>{box(d.looked)}Tomorrow’s calendar checked</p><p>{box()}Tomorrow’s 1 + {SHOULDS} chosen</p></div>
      </div>
      <div className="write"><em>One good thing today</em><span>{d.good}</span></div>
    </div>, document.body);
}

/** A page for one day: one must-do, two should-dos, whatever comes up, and a short close in the evening. */
export function DayScreen({ v, now, a, go, openBell }: ScreenProps) {
  const [next, setNext] = useState(false), [picking, setPicking] = useState<'must' | number | null>(null), [setup, setSetup] = useState(false), [jot, setJot] = useState('');
  const t = next ? shift(now, 1) : startOfDay(now), d = dayFor(v.days, t, now), today = dayFor(v.days, now, now), tomorrow = dayFor(v.days, shift(now, 1), now);
  const fresh = useRef(d); fresh.current = d;
  const save = (c: Partial<Day>, ...more: Task[]) => { const n = { ...fresh.current, ...c }; fresh.current = n; a.put(n, ...more); };
  const all = [...v.priority, ...v.stored, ...v.done], find = (id?: string | null) => (id ? all.find((x) => x.id === id) : undefined);
  const must = find(d.must), shoulds = Array.from({ length: SHOULDS }, (_, n) => find(d.shoulds[n])), chosen = [must, ...shoulds].filter((x): x is Task => Boolean(x));
  /** Empty places are kept as '', so the second can be filled before the first. */
  const place = (where: 'must' | number, id: string): Partial<Day> => (where === 'must' ? { must: id || null } : { shoulds: Array.from({ length: SHOULDS }, (_, n) => (n === where ? id : d.shoulds[n] ?? '')) });
  const list = [...(v.running ? [{ t: v.running, why: 'Running now' }] : []), ...pickUp(v, now)].filter((p) => !chosen.some((c) => c.id === p.t.id));

  // What was chosen for the day before and is still open.
  const before = dayFor(v.days, shift(t, -1), now), left = next || d.must || d.shoulds.some(Boolean) ? [] : [before.must, ...before.shoulds].map(find).filter((x): x is Task => Boolean(x && x.status !== 'done'));
  const caught = v.notes.filter((n) => startOfDay(n.createdAt) === t), loose = caught.filter((n) => !d.kept.includes(n.id));
  const w = week(v.days, t, d.habits), ready = Boolean(find(tomorrow.must));

  const slot = (where: 'must' | number, x?: Task) => x
    ? <div className="dayslot">{x.status === 'done' ? <div className="card line finished"><span className="icon-ok"><Icon name="done" /></span><span className="title grow"><s><Rich text={x.title} /></s><small>Done</small></span></div> : <TaskRow t={x} now={now} a={a} strong={where === 'must'} />}<button className="mini" aria-label={`Take ${plain(x.title)} off this day`} title="Take it off this day" onClick={() => save(place(where, ''))}><Icon name="close" /></button></div>
    : <button className="fill" onClick={() => setPicking(where)}>{where === 'must' ? 'Choose the one thing that must happen' : 'Choose a should-do'}</button>;

  return <>
    <Header icon="day" title="My Day" sub={fullDate(t)} settings={openBell}><button className="bell show" aria-label="Print this page" title="Print this page" onClick={() => print()}><Icon name="print" /></button></Header>
    <div className="seg" role="group" aria-label="Day"><button aria-pressed={!next} onClick={() => setNext(false)}>Today</button><button aria-pressed={next} onClick={() => setNext(true)}>Tomorrow</button></div>

    <div className="split">
      <div className="stack">
        {left.length > 0 && <div className="note demo"><span>{left.length} not finished yesterday.</span><button className="link" onClick={() => { const had = before.must && left[0].id === before.must ? left : [undefined, ...left]; save({ must: had[0]?.id ?? null, shoulds: had.slice(1, 1 + SHOULDS).map((x) => x!.id) }); }}>Bring forward</button></div>}
        <section className="card panel daymust">
          <h3><span>1 must-do</span><small>If only this gets done, the day counts</small></h3>
          {slot('must', must)}
          <div className="lab">First 15-minute step</div>
          <Line key={`step${d.id}`} value={d.step} label="First 15-minute step" placeholder="What will your hands do first?" save={(step) => save({ step })} />
        </section>
        <section><h3><span>{SHOULDS} should-dos</span></h3><div className="list">{shoulds.map((x, n) => <div key={n}>{slot(n, x)}</div>)}</div></section>
        {!next && <section>
          <h3><span>Capture</span><small>Write it now, decide tonight</small></h3>
          <form className="newtag" onSubmit={(e) => { e.preventDefault(); if (jot.trim()) { a.put(newNote(jot, 'paper')); setJot(''); } }}><input aria-label="Capture something" placeholder="A request, an idea, a promise…" value={jot} maxLength={300} onChange={(e) => setJot(e.target.value)} /><button className="btn green small" disabled={!jot.trim()}>Save</button></form>
          {loose.length > 0 && <div className="list caught">{loose.map((n) => <div className="card caughtrow" key={n.id}><b><Rich text={n.title} /></b><div><button className="link" onClick={() => a.growNote(n, 'task')}>Make a task</button><button className="link" onClick={() => save({ kept: [...d.kept, n.id] })}>Keep as a note</button><button className="link warn" onClick={() => a.remove(n)}>Drop</button></div></div>)}</div>}
        </section>}
      </div>
      <div className="stack">
        {!next && <section>
          <h3><span>Daily ticks</span><small>{w.n} of {w.of} in 7 days</small></h3>
          <div className="list">{d.habits.map((h) => <Tick key={h} label={h} on={d.ticked.includes(h)} toggle={() => save({ ticked: d.ticked.includes(h) ? d.ticked.filter((x) => x !== h) : [...d.ticked, h] })} />)}</div>
        </section>}
        <section>
          <h3 className="dayhead"><span>Time plan</span><button className="link" onClick={() => setSetup(true)}>Edit</button></h3>
          <div className="card dayplan">{d.plan.map((r, n) => <div key={n}><b>{r.at}</b><span>{r.text}</span></div>)}{!d.plan.length && <p className="empty">No time plan. Tap Edit to write one.</p>}</div>
        </section>
        {!next && <section>
          <h3><span>Before closing the laptop</span></h3>
          <div className="card dayplan close">
            <div className={loose.length ? '' : 'ok'}><Icon name={loose.length ? 'notes' : 'done'} /><span>{loose.length ? `${loose.length} captured to sort: do, date or drop` : 'Nothing left to sort'}</span></div>
            <label className={today.looked ? 'ok' : ''}><input type="checkbox" checked={today.looked} onChange={() => save({ looked: !d.looked })} /><span>Tomorrow’s calendar checked</span><button type="button" className="link" onClick={() => go('todo')}>See it</button></label>
            <div className={ready ? 'ok' : ''}><Icon name={ready ? 'done' : 'todo'} /><span>{ready ? 'Tomorrow’s must-do is chosen' : 'Choose tomorrow’s must-do'}</span><button className="link" onClick={() => { setNext(true); scrollTo(0, 0); }}>{ready ? 'See it' : 'Plan'}</button></div>
          </div>
          <div className="lab goodlab">One good thing today</div>
          <Line key={`good${d.id}`} value={d.good} label="One good thing today" placeholder="However small" save={(good) => save({ good })} />
        </section>}
      </div>
    </div>

    {picking !== null && <PickSheet what={picking === 'must' ? 'Your 1 must-do' : 'A should-do'} list={list} now={now} close={() => setPicking(null)}
      pick={(x) => { save(place(picking, x.id)); setPicking(null); }}
      add={(title) => { const x = newTask({ title, status: v.priority.length < limit() ? 'priority' : 'stored' }); save(place(picking, x.id), x); setPicking(null); }} />}
    {setup && <SetupSheet d={d} close={() => setSetup(false)} save={(c) => {
      save(c);
      // A day already planned ahead follows along.
      const later = v.days.filter((x) => x.date > d.date).map((x) => ({ ...x, habits: c.habits!, plan: c.plan! }));
      if (later.length) a.put(...later);
    }} />}
    <Paper d={d} t={t} must={must} shoulds={shoulds} notes={caught} />
  </>;
}
