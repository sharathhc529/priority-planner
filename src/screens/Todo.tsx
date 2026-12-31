import { useState } from 'react';
import type { Actions, ScreenProps } from '../App';
import type { Task } from '../types';
import { hours, own, plan, planned, taken, type Busy, type useBusy } from '../busy';
import { Keybits } from '../Keybits';
import { Axis, rule, Strip } from './Ahead';
import { clock, dueText, dur, minutesLeft, startOfDay, toField } from '../logic';
import { DAY, nextAt, nextFree, planDay, type Row, type Todo } from '../todo';
import { TabIcon } from '../TabIcon';
import { Icon } from '../Icon';
import { plain, Rich } from '../Rich';
import { Sheet } from '../Sheet';
import { SlotPicker } from '../SlotPicker';
import { TagLine } from '../TagPicker';
import { Check } from '../TaskRow';
import { TimeField } from '../TimeField';
import { Running } from './InProgress';

const MIN = 60_000;
const at = (t: number, now: number) => `${clock(t)}${startOfDay(t) > startOfDay(now) ? ' tomorrow' : ''}`;
const away = (t: number, now: number) => (t - now < MIN ? 'Now' : `In ${dur(Math.round((t - now) / MIN))}`);

/** Any time chosen here is the next time the clock shows it, so no date is needed. */
function TimeSheet({ t, d, now, a, close }: { t: Task; d: Todo; now: number; a: Actions; close: () => void }) {
  const need = minutesLeft(t), rest = d.busy.filter(([s]) => s !== t.at), base = t.at && t.at > now ? t.at : now;
  const picks = new Map<number, string>(), add = (x: number | null, name: string) => { if (x && x !== t.at && x < now + DAY && !picks.has(x)) picks.set(x, name); };
  add(nextFree(need, now, rest), 'Next free time');
  [30, 60].forEach((m) => add(Math.ceil((base + m * MIN) / (5 * MIN)) * 5 * MIN, `${dur(m)} ${t.at && t.at > now ? 'later' : 'from now'}`));
  d.parts.slice(1).forEach((p) => add(nextFree(need, now, rest, p.from, p.to), p.name));
  const set = (x: number | null) => { close(); a.setAt(t, x); };
  return (
    <Sheet label="When will you do it?" close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b className="grow"><Rich text={t.title} /></b></div>
      <p>Needs about {dur(need)}.{t.due ? ` ${dueText(t.due, now)}.` : ''}</p>
      {[...picks].map(([x, name]) => <button key={x} className="pick timepick" onClick={() => set(x)}><b className="grow">{at(x, now)}</b><small>{name}</small></button>)}
      <div className="lab">Another time</div>
      <TimeField label="Time" value={t.at ? toField(t.at).slice(11) : ''} onChange={(x) => set(nextAt(x, now))} />
      {t.at && <button className="btn quiet full" onClick={() => set(null)}>Take off To Do</button>}
    </Sheet>
  );
}

/** The next 24 hours in slots, with what matters most on top. */
export function Today({ v, now, a, go, g, d, add, wider }: ScreenProps & { g: ReturnType<typeof useBusy>; d: Todo; add: (at: number | null) => void; wider: () => void }) {
  const [timing, setTiming] = useState<string | null>(null), [slots, setSlots] = useState(false);
  const open = [...v.priority, ...v.stored], sheet = open.find((t) => t.id === timing);
  const cals = g.accounts.flatMap((x) => x.cals), next = v.running ? undefined : d.rows[0];
  // Before anything is planned, the most pressing few are offered.
  const ripe = d.ripe.length ? d.ripe : d.rows.length ? [] : d.need.slice(0, 3).map((p) => p.t);
  const gap = next ? Math.floor((next.at - now) / MIN) : 0, filler = !v.running && gap >= 15 ? d.need.find((p) => minutesLeft(p.t) <= gap - 5) : undefined;
  const colour = (b: Busy) => b.color ?? cals.find((c) => c.id === b.cal)?.color ?? '#646A62';
  const day = plan([...v.allEvents.map(own), ...open.filter((t) => t.at && t.at + 15 * MIN > now).map(planned), ...taken(g.accounts)], now, hours())[0], ruler = rule([day], hours());
  const clash = d.rows.filter((r) => r.clash), late = d.owed.length;
  const from = (r: Row) => (r.e ? 'Event' : r.r ? 'Reminder' : cals.find((c) => c.id === r.g?.cal)?.name ?? 'Google Calendar');
  const look = (r: Row) => () => (r.t ? a.setForm({ task: r.t }) : r.e ? a.setPlan({ was: r.e }) : r.r && a.setRemind({ item: r.r }));

  const row = (r: Row) => {
    const body = <>{r.g ? r.title : <Rich text={r.title} />}
      <small>{r.t ? dur(minutesLeft(r.t)) : `${from(r)}${r.end > r.at ? `, until ${clock(r.end)}` : ''}`}{r.t?.due && <span className={r.end > r.t.due ? 'warn' : ''}>, {r.end > r.t.due ? 'ends after its deadline' : dueText(r.t.due, now).toLowerCase()}</span>}{r.clash && <span className="warn">, overlaps something</span>}</small>
      {r.t && <TagLine t={r.t} />}</>;
    return <div className={`card line todo ${r.t ? '' : 'fixed'}`} key={r.id}>
      {r.t ? <Check t={r.t} a={a} /> : <span className="mark"><TabIcon name={r.r ? 'remind' : 'calendar'} /></span>}
      {r.t ? <button className="when-at" aria-label={`Change time, ${clock(r.at)}: ${plain(r.title)}`} onClick={() => setTiming(r.id)}>{clock(r.at)}</button> : <time className="when-at">{clock(r.at)}</time>}
      {r.g ? <div className="title grow">{body}</div> : <button className="title grow" onClick={look(r)}>{body}</button>}
      {r.t && <button className="btn square small" aria-label={`Start ${plain(r.title)}`} title="Start 15 minutes" onClick={() => a.start(r.t!)}><Icon name="play" /></button>}
      {r.r && <button className="btn small" aria-label={`Done: ${plain(r.title)}`} onClick={() => a.finishRepeat(r.r!)}>Done</button>}
    </div>;
  };

  return <>
    <button className="card ribbon" aria-label="Today, hour by hour. Open the next 30 days" onClick={wider}><Axis r={ruler} /><Strip d={day} r={ruler} now={now} colour={colour} /></button>
    <Keybits list={[
      d.due[0] && { key: 'due', tone: 'red', big: `Due ${clock(d.due[0].due!)}`, text: plain(d.due[0].title), open: () => a.setForm({ task: d.due[0] }) },
      clash.length > 0 && { key: 'clash', tone: 'red', big: 'Overlap', text: `${clock(clash[0].at)}, ${plain(clash[0].title)}`, open: () => setTiming(clash[0].id) },
      late > 0 && { key: 'owed', tone: 'amber', big: `${late} reminder${late > 1 ? 's' : ''}`, text: 'past the date', open: () => go('remind') },
      d.longest && d.longest[1] - d.longest[0] >= 30 * MIN && { key: 'gap', tone: 'green', big: `${dur(Math.floor((d.longest[1] - d.longest[0]) / MIN))} free`, text: `from ${at(d.longest[0], now)}`, open: () => add(Math.ceil(d.longest![0] / (5 * MIN)) * 5 * MIN) },
    ]} />
    {d.wholeDay.length > 0 && <p className="note">All day: {d.wholeDay.map((t) => plain(t)).join(', ')}</p>}

    <div className="split">
      <div className="stack">
        {v.running ? <Running t={v.running} now={now} a={a} /> : next ? (
          <section className="card hero upnext">
            <div className="tag"><i />Up next</div>
            <b className="count-in">{away(next.at, now)}</b>
            {next.g ? <h2>{next.title}</h2> : <button className="open" onClick={look(next)}><h2><Rich text={next.title} /></h2></button>}
            <p>{at(next.at, now)}{next.t ? `, needs about ${dur(minutesLeft(next.t))}` : next.end > next.at ? ` to ${clock(next.end)}, ${from(next)}` : `, ${from(next)}`}</p>
            {next.t && <div className="row">
              <button className="btn grow green" onClick={() => a.start(next.t!)}><Icon name="play" />Start</button>
              <button className="btn" onClick={() => a.done(next.t!)}><Icon name="done" />Done</button>
              <button className="btn" aria-label="Move it 30 minutes later" onClick={() => a.setAt(next.t!, Math.max(next.at, Math.ceil(now / (5 * MIN)) * 5 * MIN) + 30 * MIN)}>+30m</button>
            </div>}
            {filler && <button className="fill" onClick={() => a.setAt(filler.t, Math.ceil(now / (5 * MIN)) * 5 * MIN)}>{dur(gap)} free before that. Fit in <b><Rich text={filler.t.title} /></b>, {dur(minutesLeft(filler.t))}?</button>}
          </section>
        ) : (
          <section className="card hero"><h2>{open.length ? 'Nothing has a time yet' : 'A clear day'}</h2><p>{open.length ? 'Give a few tasks a time and they will line up here, soonest first.' : 'Add something small and give it a time.'}</p></section>
        )}
        {ripe.length > 0 && <button className="btn green full planme" onClick={() => a.planMany(planDay(ripe, d, now), ripe.length)}><Icon name="swap" />{d.rows.some((r) => r.t) || d.late.length ? `Find a time for ${ripe.length} more` : 'Plan my day'}</button>}

        {(d.late.length > 0 || d.owed.length > 0) && <section>
          <h3><span className="warn">Time has passed</span></h3>
          <div className="list">
            {d.late.map((t) => <div className="card line todo" key={t.id}><Check t={t} a={a} /><button className="title grow" onClick={() => a.setForm({ task: t })}><Rich text={t.title} /><small className="warn">Was {startOfDay(t.at!) === startOfDay(now) ? clock(t.at!) : new Date(t.at!).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</small></button><button className="btn small" aria-label={`New time for ${plain(t.title)}`} onClick={() => setTiming(t.id)}>New time</button></div>)}
            {d.owed.map((r) => <div className="card line todo" key={r.id}><span className="mark"><TabIcon name="remind" /></span><button className="title grow" onClick={() => a.setRemind({ item: r })}><Rich text={r.title} /><small className="warn">Reminder, was due {new Date(r.next).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small></button><button className="btn small" aria-label={`Done: ${plain(r.title)}`} onClick={() => a.finishRepeat(r)}>Done</button></div>)}
          </div>
        </section>}

        {d.parts.map((p, n) => {
          const first = nextFree(15, now, d.busy, p.from, p.to);
          return <section key={p.name} className="slot">
            <h3><span>{p.name}<small>until {at(p.to, now)}{p.free >= 5 ? `, ${dur(Math.floor(p.free / 5) * 5)} free` : ', no free time'}</small></span>
              {n === 0 && <button className="link" onClick={() => setSlots(true)}>Slots</button>}<button className="mini" aria-label={`Add a task: ${p.name}`} onClick={() => add(first ?? Math.ceil(p.from / (5 * MIN)) * 5 * MIN)}><Icon name="plus" /></button></h3>
            <div className="list">{p.rows.map(row)}{!p.rows.length && <p className="empty">Nothing planned.</p>}</div>
          </section>;
        })}
      </div>

      <div className="stack">
        {d.need.length > 0 && <section>
          <h3>Needs a time <small>Most pressing first</small></h3>
          <div className="list">{d.need.slice(0, 6).map(({ t, why, late }) => { const x = nextFree(minutesLeft(t), now, d.busy); return (
            <div className="card line todo" key={t.id}><Check t={t} a={a} /><button className="title grow" onClick={() => a.setForm({ task: t })}><Rich text={t.title} /><small className={late ? 'warn' : ''}>{why}, {dur(minutesLeft(t))}</small></button>
              {x && <button className="btn small give" aria-label={`Plan ${plain(t.title)} at ${at(x, now)}`} onClick={() => a.setAt(t, x)}><Icon name="plus" />{clock(x)}</button>}
              <button className="mini" aria-label={`Choose a time for ${plain(t.title)}`} onClick={() => setTiming(t.id)}><Icon name="now" /></button></div>); })}</div>
        </section>}
      </div>
    </div>
    {sheet && <TimeSheet t={sheet} d={d} now={now} a={a} close={() => setTiming(null)} />}
    {slots && <Sheet label="Slots" close={() => setSlots(false)}><div className="top"><button className="mini" aria-label="Close" onClick={() => setSlots(false)}><Icon name="close" /></button><b>Slots</b></div><SlotPicker /><p>Tasks move up by themselves as their time gets closer. You can also change this in Settings.</p></Sheet>}
  </>;
}
