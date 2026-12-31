import { plain, Rich } from '../Rich';
import { useMemo, useState, type FormEvent } from 'react';
import type { ScreenProps } from '../App';
import type { Busy, Cal, Day, Linked } from '../busy';
import { addDays, checkLink, DAYS, freeTime, HOUR, hours, MINE, MOST, openings, own, plan, planned, setHours, taken, type useBusy } from '../busy';
import { clock, dur, startOfDay } from '../logic';
import { between } from '../repeat';
import { Keybits } from '../Keybits';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';

const long = (ms: number) => dur(Math.round(ms / 60_000));
const name = (t: number, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('en-GB', o);
const hourName = (h: number) => (h % 24 === 0 ? '12 am' : h === 12 ? '12 pm' : `${h % 12} ${h < 12 ? 'am' : 'pm'}`);
const small = (h: number) => `${h % 12 || 12}${h % 24 < 12 ? 'a' : 'p'}`;
interface Mark { key: string; at: number; kind: 'task' | 'remind'; title: string; open: () => void }
const NEED = [[30, '30 min'], [60, '1 hour'], [120, '2 hours'], [240, '4 hours']] as const;

function LinkSheet({ close, add }: { close: () => void; add: (url: string, name: string) => Promise<string> }) {
  const [text, setText] = useState(''), [title, setTitle] = useState(''), [wrong, setWrong] = useState(''), [busy, setBusy] = useState(false);
  const go = async (e: FormEvent) => {
    e.preventDefault();
    const c = checkLink(text);
    if (!c.url) return setWrong(c.wrong!);
    setBusy(true); setWrong('');
    const w = await add(c.url, title);
    setBusy(false);
    if (w) setWrong(w); else close();
  };
  return (
    <Sheet label="Add a calendar link" close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>Add a calendar link</b></div>
      <form className="form stackin" onSubmit={go}>
        <label className="lab" htmlFor="cal-link">Link</label>
        <input id="cal-link" value={text} autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode="url" placeholder="Paste it here" onChange={(e) => { setText(e.target.value); setWrong(''); }} />
        <label className="lab" htmlFor="cal-name">Name (optional)</label>
        <input id="cal-name" value={title} maxLength={40} autoComplete="off" placeholder="Work, Family" onChange={(e) => setTitle(e.target.value)} />
        {wrong && <p className="warn" role="alert">{wrong}</p>}
        <button className="btn dark full" disabled={!text.trim() || busy}>{busy ? 'Reading…' : 'Add calendar'}</button>
      </form>
      <details className="extra"><summary>Where to find the link</summary>
        <p><b>Google:</b> on a computer, open Calendar settings, choose the calendar, then Integrate calendar. Copy “Secret address in iCal format”.</p>
        <p><b>Outlook:</b> on the web, open Settings, Calendar, Shared calendars. Publish the calendar and copy the ICS link.</p>
        <p><b>iCloud:</b> share the calendar as a Public Calendar and copy its link.</p></details>
      <p>Anyone with this link can read that calendar, so don't share it. It's kept on this device only. The app's Google script fetches the calendar each time and keeps nothing.</p>
    </Sheet>
  );
}

function Choose({ accounts, close, save, drop, add, link }: { accounts: Linked[]; close: () => void; save: (c: Cal[], h: [number, number]) => void; drop?: (email: string) => void; add?: () => void; link?: () => void }) {
  const cals = accounts.flatMap((x) => x.cals);
  const [flip, setFlip] = useState<Set<string>>(new Set());
  const [[a, b], setH] = useState(hours);
  const on = (c: Cal) => c.on !== flip.has(c.id);
  return (
    <Sheet label="Calendars and hours" close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>Calendars and hours</b></div>
      <div className="lab">Hours you plan in</div>
      <div className="span2"><select className="field" aria-label="Day starts" value={a} onChange={(e) => setH([+e.target.value, Math.max(b, +e.target.value + 1)])}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourName(h)}</option>)}</select><span>to</span>
        <select className="field" aria-label="Day ends" value={b} onChange={(e) => setH([Math.min(a, +e.target.value - 1), +e.target.value])}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h + 1}>{hourName(h + 1)}</option>)}</select></div>
      {accounts.map((x) => <div className="stackin" key={x.email}><div className="lab">{x.url ? 'Added by link' : x.email}{drop && <button className="link" aria-label={`Remove ${x.url ? x.cals[0].name : x.email}`} onClick={() => drop(x.email)}>Remove</button>}</div>
        {x.cals.map((c) => <label className="pick" key={c.id}><input type="checkbox" checked={on(c)} onChange={() => setFlip((s) => { const n = new Set(s); if (!n.delete(c.id)) n.add(c.id); return n; })} /><i className="swatch" style={{ background: c.color }} /><span><b>{c.name}</b></span></label>)}</div>)}
      {add && accounts.filter((x) => !x.url).length < MOST && <button className="dashed" onClick={() => { close(); add(); }}><Icon name="plus" />{accounts.some((x) => !x.url) ? 'Add another Google account' : 'Connect a Google account'}</button>}
      {link && <button className="dashed" onClick={() => { close(); link(); }}><Icon name="plus" />Add a calendar link</button>}
      <button className="btn dark full" onClick={() => { close(); save(cals.map((c) => ({ ...c, on: on(c) })), [a, b]); }}>Save</button>
    </Sheet>
  );
}

const hour = (d: Day, t: number) => (t - d.day) / HOUR;
/** The strips cover your hours, and stretch when something falls outside them. */
export function rule(days: Day[], mine: [number, number]) {
  const lo = Math.max(0, Math.floor(Math.min(mine[0], ...days.flatMap((d) => d.parts.map((p) => hour(d, p.from)))))), hi = Math.min(24, Math.ceil(Math.max(mine[1], ...days.flatMap((d) => d.parts.map((p) => hour(d, p.to))))));
  const step = hi - lo > 15 ? 4 : hi - lo > 8 ? 3 : 2, ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((h) => h % step === 0);
  return { lo, hi, mine, ticks, x: (h: number) => `${Math.min(100, Math.max(0, ((h - lo) / (hi - lo)) * 100))}%` };
}
export const Axis = ({ r }: { r: ReturnType<typeof rule> }) => <div className="axis" aria-hidden="true"><span>{r.ticks.map((h) => <small key={h} style={{ left: r.x(h) }}>{small(h)}</small>)}</span></div>;
/** One day as a strip of hours. Today's keeps its name, so it can travel from one view to another. */
export function Strip({ d, r, now, colour }: { d: Day; r: ReturnType<typeof rule>; now: number; colour: (b: Busy) => string }) {
  const { lo, hi, mine, ticks, x } = r, today = d.day === startOfDay(now);
  return <span className="dayline" style={today ? { viewTransitionName: 'today' } : undefined}>
    <i className="hours" style={{ left: x(mine[0]), right: `calc(100% - ${x(mine[1])})` }} />
    {ticks.map((h) => <i key={h} className="tickline" style={{ left: x(h) }} />)}
    {d.full && <i className="whole" style={{ '--c': colour(d.flags.find((f) => !f.free)!) } as object} />}
    {d.parts.map((p) => <i key={p.id} title={`${clock(p.from)} ${plain(p.title)}`} className={p.maybe || p.free ? 'block maybe' : 'block'} style={{ '--c': colour(p), left: x(hour(d, p.from)), width: `max(4px, calc(${x(hour(d, p.to))} - ${x(hour(d, p.from))} - 1px))`, top: `${(p.lane / p.lanes) * 100}%`, height: `calc(${100 / p.lanes}% - ${p.lanes > 1 ? 1 : 0}px)` } as object} />)}
    {today && hour(d, now) > lo && hour(d, now) < hi && <i className="nowline" style={{ left: x(hour(d, now)) }} />}
  </span>;
}
type Google = ReturnType<typeof useBusy>;

/** Thirty days on one page: each day is a strip of hours, and opens into its own log of taken and free time. */
export function Ahead({ v, now, a, g, openSettings }: ScreenProps & { g: Google; openSettings: () => void }) {
  const [mine, setMine] = useState(hours), [choose, setChoose] = useState(false), [linking, setLinking] = useState(false);
  const [shown, setShown] = useState<number | null>(startOfDay(now)), [need, setNeed] = useState(60);
  const cals = g.accounts.flatMap((x) => x.cals), on = cals.filter((c) => c.on), minute = Math.floor(now / 60_000);
  const colour = (b: Busy) => b.color ?? cals.find((c) => c.id === b.cal)?.color ?? '#646A62';
  const days = useMemo(() => plan([...v.allEvents.map(own), ...[...v.priority, ...v.stored].filter((t) => t.at && t.at + 900_000 > now).map(planned), ...taken(g.accounts)], now, mine), [v, g.accounts, minute, mine]);
  const marks = useMemo(() => {
    const m = new Map<number, Mark[]>(), add = (x: Mark) => { const d = startOfDay(x.at); m.set(d, [...(m.get(d) ?? []), x]); };
    [...v.priority, ...v.stored].forEach((t) => t.due && add({ key: t.id, at: t.due, kind: 'task', title: t.title, open: () => a.setForm({ task: t }) }));
    v.repeats.forEach((r) => between(r, addDays(now, DAYS)).forEach((t) => add({ key: `${r.id}${t}`, at: t, kind: 'remind', title: r.title, open: () => a.setRemind({ item: r }) })));
    return m;
  }, [v, minute]);

  // The oldest reading, so the time shown is true of every account.
  const linked = g.accounts.length, signed = g.accounts.filter((x) => !x.url).length, synced = Math.min(...g.accounts.map((x) => x.at));

  const ruler = rule(days, mine);

  const booked = days.reduce((s, d) => s + d.booked, 0), fullest = days.reduce((m, d) => (d.booked > m.booked ? d : m)), clear = days.find((d, n) => n > 0 && !d.booked);
  const clash = days.find((d) => d.parts.some((p) => p.clash)), soon = [...marks].filter(([d, l]) => d < addDays(now, 7) && d >= startOfDay(now) && l.some((k) => k.kind === 'task' && k.at > now)).map(([d]) => d).sort((p, q) => p - q);
  const reveal = (d: number) => { setShown(d); requestAnimationFrame(() => document.getElementById(`d${d}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })); };
  const spots = openings(days, need * 60_000);
  const weeks: Day[][] = [];
  days.forEach((d, n) => { if (!n || new Date(d.day).getDay() === 1) weeks.push([d]); else weeks.at(-1)!.push(d); });

  const log = (d: Day) => {
    const m = marks.get(d.day) ?? [], today = d.day === startOfDay(now);
    const rows = [
      ...d.parts.map((p) => ({ at: p.from, node: (
        <div className="logrow" key={p.id}><time>{clock(p.from)}<small>{clock(p.to)}</small></time><i className={p.maybe ? 'edge maybe' : 'edge'} style={{ '--c': colour(p) } as object} />
          <span className="grow"><b>{p.mine || p.task ? <Rich text={p.title} /> : p.title}</b><small>{p.task ? 'Planned task' : p.mine ? 'Priority Planner' : cals.find((c) => c.id === p.cal)?.name}{`, ${long(p.to - p.from)}`}{p.place && `, ${p.place}`}</small>{(p.maybe || p.clash) && <small className="warn">{[p.clash && 'Overlaps something else', p.maybe && 'Not accepted yet'].filter(Boolean).join('. ')}</small>}</span>
          {p.task ? <button className="link" aria-label={`Open ${plain(p.title)}`} onClick={() => a.setForm({ task: p.task })}>Open</button> : p.mine ? <button className="link" aria-label={`Open ${plain(p.title)}`} onClick={() => a.setPlan({ was: p.mine })}>Open</button> : p.link && <a className="link" href={p.link} target="_blank" rel="noreferrer" aria-label={`Open ${plain(p.title)} in Google Calendar`}>Open</a>}</div>) })),
      ...d.open.map(([s, e]) => ({ at: s, node: <button className="logrow gap" key={`f${s}`} onClick={() => a.setPlan({ at: s, end: Math.min(e, s + HOUR) })}><time>{clock(s)}<small>{clock(e)}</small></time><i className="edge" /><span className="grow"><b>{long(e - s)} free</b></span><Icon name="plus" /></button> })),
      ...m.map((k) => ({ at: k.at, node: <div className="logrow" key={k.key}><time>{clock(k.at)}</time><i className="dotted"><u className={k.kind} /></i><span className="grow"><b>{k.title}</b><small>{k.kind === 'task' ? 'Task due' : 'Reminder'}</small></span><button className="link" aria-label={`Open ${plain(k.title)}`} onClick={k.open}>Open</button></div> })),
    ].sort((p, q) => p.at - q.at);
    return <div className="daylog">
      {d.flags.map((f) => <div className="logrow" key={f.id}><time>All day</time><i className="edge" style={{ '--c': colour(f) } as object} /><span className="grow"><b>{f.mine ? <Rich text={f.title} /> : f.title}</b><small>{f.mine ? 'Priority Planner' : cals.find((c) => c.id === f.cal)?.name}{!f.free && ', takes the whole day'}</small></span>{f.mine && <button className="link" aria-label={`Open ${plain(f.title)}`} onClick={() => a.setPlan({ was: f.mine })}>Open</button>}</div>)}
      {rows.map((r) => r.node)}
      {!rows.length && !d.flags.length && <p className="empty">{today ? 'Nothing left of your hours today.' : 'Nothing here.'}</p>}
    </div>;
  };

  return <>
    <div className="card gbar">
      <span className="grow">{linked ? <><b>{on.length} calendar{on.length === 1 ? '' : 's'}{signed > 1 && signed === linked && ` from ${signed} accounts`}</b><small>{g.sample && 'Samples. '}{g.busy ? 'Reading…' : `Synced ${startOfDay(synced) === startOfDay(now) ? '' : `${name(synced)}, `}${clock(synced)}`}</small></>
        : <><b>See your Google calendars here</b><small>{g.can ? "The app only looks. It can't change them, and what it reads stays on this device." : 'Sign in with Google first.'}</small></>}</span>
      {g.can || linked ? <button className={linked ? 'btn small' : 'btn green small'} disabled={g.busy} onClick={() => void g.sync()}>{linked ? 'Sync' : g.busy ? 'Reading…' : 'Connect'}</button> : <button className="btn small" onClick={openSettings}>Sign in</button>}
      <button className="mini" aria-label="Calendars and hours" onClick={() => setChoose(true)}><Icon name="gear" /></button>
      {!g.sample && (linked > 0 || g.canLink) && <span className="addacc">{g.can && linked > 0 && signed < MOST && <button className="link" disabled={g.busy} onClick={() => void g.add()}>{signed ? 'Add another Google account' : 'Connect a Google account'}</button>}{g.canLink && <button className="link" disabled={g.busy} onClick={() => setLinking(true)}>{linked ? 'Add a link' : 'Or paste a calendar link'}</button>}</span>}
    </div>
    {g.error && <p className="warn" role="alert">{g.error}</p>}
    <Keybits list={[
      clash && { key: 'clash', tone: 'red', big: 'Overlap', text: name(clash.day), open: () => reveal(clash.day) },
      soon.length > 0 && { key: 'due', tone: 'red', big: `${soon.length} deadline${soon.length > 1 ? 's' : ''}`, text: `in 7 days, first ${name(soon[0], { weekday: 'short' })}`, open: () => reveal(soon[0]) },
      fullest.booked > 0 && { key: 'full', tone: 'amber', big: name(fullest.day), text: `fullest day, ${long(fullest.booked)}`, open: () => reveal(fullest.day) },
      clear && { key: 'clear', tone: 'green', big: name(clear.day), text: 'next clear day', open: () => reveal(clear.day) },
    ]} />
    <section className="card finder"><h3>Find time for</h3>
      <div className="seg" role="group" aria-label="How long">{NEED.map(([m, l]) => <button key={m} aria-pressed={need === m} onClick={() => setNeed(m)}>{l}</button>)}</div>
      <div className="spots">{spots.map(([s]) => <button key={s} onClick={() => a.setPlan({ at: s, end: s + need * 60_000 })}><b>{startOfDay(s) === startOfDay(now) ? 'Today' : name(s)}</b>{clock(s)}</button>)}{!spots.length && <p className="empty">No opening that long in your hours.</p>}</div>
    </section>
    <section className="card board">
      <h3>30 days <small>{booked ? `${Math.round(booked / HOUR)}h booked` : 'Nothing booked'}</small></h3>
      <Axis r={ruler} />
      {weeks.map((w, n) => <div key={w[0].day}>
        <h3>{n ? `${name(w[0].day, { day: 'numeric', month: 'short' })} to ${name(w.at(-1)!.day, { day: 'numeric', month: 'short' })}` : 'This week'} <small>{long(w.reduce((s, d) => s + d.booked, 0)) || '0m'} booked</small></h3>
        {w.map((d) => { const left = freeTime(d), m = marks.get(d.day) ?? [], weekend = [0, 6].includes(new Date(d.day).getDay()), today = d.day === startOfDay(now), open = shown === d.day;
          const free = d.full ? 'Away' : today && now > d.stop - 900_000 ? 'Over' : !d.booked && !today ? 'Clear' : left < 15 * 60_000 ? 'Full' : `${Math.floor(left / HOUR * 2) / 2 || '<½'}h free`.replace('.5', '½').replace(/^0½/, '½');
          return <div key={d.day} id={`d${d.day}`} className={`dayrow${open ? ' open' : ''}${today ? ' istoday' : ''}`}>
            <button aria-expanded={open} aria-label={`${name(d.day, { weekday: 'long', day: 'numeric', month: 'long' })}. ${d.parts.length + d.flags.length} booked, ${free}`} onClick={() => setShown(open ? null : d.day)}>
              <span className={weekend ? 'date end' : 'date'}><small>{today ? 'Today' : name(d.day, { weekday: 'short' })}</small><b>{new Date(d.day).getDate()}</b></span>
              <Strip d={d} r={ruler} now={now} colour={colour} />
              <span className="spare">{free}{(m.length > 0 || d.flags.length > 0) && <em>{d.flags.some((f) => f.free) && <u className="flag" style={{ background: colour(d.flags.find((f) => f.free)!) }} />}{[...new Set(m.map((k) => k.kind))].map((k) => <u key={k} className={k} />)}</em>}</span>
            </button>
            {open && log(d)}
          </div>; })}
      </div>)}
      <div className="calkey wrap"><span><i className="swatch" style={{ background: MINE }} />Priority Planner</span><span><i className="swatch" style={{ background: '#3E7A55' }} />Planned task</span>{on.map((c) => <span key={c.id}><i className="swatch" style={{ background: c.color }} />{c.name}</span>)}<span><i className="swatch maybe" style={{ '--c': '#646A62' } as object} />Not accepted yet</span><span><u className="task" />Task due</span><span><u className="remind" />Reminder</span></div>
    </section>
    {linking && <LinkSheet close={() => setLinking(false)} add={g.addLink} />}
    {choose && <Choose accounts={g.accounts} close={() => setChoose(false)} drop={g.sample ? undefined : g.drop} add={g.can && !g.sample ? () => void g.add() : undefined} link={g.canLink ? () => setLinking(true) : undefined} save={(c, h) => { setHours(...h); setMine(h); g.choose(c); }} />}
  </>;
}
