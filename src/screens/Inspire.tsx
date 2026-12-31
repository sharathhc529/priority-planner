import { useMemo, useState } from 'react';
import type { ScreenProps } from '../App';
import { useIdea } from '../idea';
import type { Idea } from '../ideas';
import { clock } from '../logic';
import { scene, shade } from '../spark';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';

/** Two drawn scenes in the same colours, melting into the words between them. */
function IdeaCard({ i }: { i: Idea }) {
  const [top, low] = useMemo(() => [scene(i.id, i.art[0]), scene(`${i.id}2`, i.art[1], i.id)], [i]);
  return <figure className="idea" key={i.id} style={{ '--deep': shade(i.id) } as object}>
    <div className="art first" dangerouslySetInnerHTML={{ __html: top }} />
    <figcaption>
      {i.say ? <blockquote>{i.say}</blockquote> : <p className="tale">{i.lesson}</p>}
      <p className="saidby"><b>{i.who}</b>{i.about && <span>{i.about}</span>}{i.from && <span>{i.from}</span>}</p>
    </figcaption>
    <div className="art last" dangerouslySetInnerHTML={{ __html: low }} />
  </figure>;
}

const left = (ms: number) => { const d = Math.ceil(ms / 86_400_000); return d > 1 ? `${Math.min(7, d)} days left` : 'last day'; };

export function InspireScreen({ now, a, openBell }: ScreenProps) {
  const s = useIdea(now), { idea } = s, [adding, setAdding] = useState(false), [say, setSay] = useState(''), [who, setWho] = useState('');
  return <>
    <Header icon="spark" title="Spark" sub={`This one stays until ${clock(s.until)}`} settings={openBell} />
    <div className="split">
      <div className="stack">
        <IdeaCard i={idea} />
        <div className="row"><button className="btn green grow" onClick={s.next}><Icon name="swap" />New idea</button>
          <button className="btn" aria-pressed={s.isKept} onClick={s.keep}><Icon name={s.isKept ? 'done' : 'plus'} />{s.isKept ? 'Kept' : 'Keep'}</button></div>
      </div>
      <div className="stack">
        {idea.say && idea.lesson && <section className="card panel"><h3>What it means</h3><p>{idea.lesson}</p></section>}
        {idea.next && <section className="card panel trynow"><h3>Try it today</h3><p>{idea.next}</p><button className="btn full" onClick={() => a.setForm({ title: idea.next })}><Icon name="plus" />Make it a task</button></section>}
        <section>
          <h3>Kept {s.kept.length > 0 && <small>{s.kept.length}</small>}</h3>
          <div className="list">
            {s.kept.map((i) => <div className="card line" key={i.id}><button className="title grow" onClick={() => { s.show(i.id); scrollTo({ top: 0, behavior: 'smooth' }); }}>{i.say ?? i.lesson}<small>{i.who}, {left(s.goes(i.id) - now)}</small></button>{i.own && <button className="mini" aria-label={`Delete: ${i.say}`} onClick={() => s.drop(i.id)}><Icon name="close" /></button>}</div>)}
            <p className="empty">{s.kept.length ? 'Each one leaves this list a week after you keep it.' : 'Tap Keep on the ones you want to come back to. They stay here for a week.'}</p>
            <button className="dashed" onClick={() => setAdding(true)}><Icon name="plus" />Add a line of your own</button>
          </div>
        </section>
      </div>
    </div>
    {adding && <Sheet label="Add a line of your own" close={() => setAdding(false)}>
      <div className="top"><button className="mini" aria-label="Close" onClick={() => setAdding(false)}><Icon name="close" /></button><b>Add a line of your own</b></div>
      <form className="form stackin" onSubmit={(e) => { e.preventDefault(); if (!say.trim()) return; s.add(say.trim(), who.trim()); setSay(''); setWho(''); setAdding(false); scrollTo(0, 0); }}>
        <label className="lab" htmlFor="own-say">The line or tip</label><textarea id="own-say" rows={3} maxLength={200} value={say} autoFocus onChange={(e) => setSay(e.target.value)} />
        <label className="lab" htmlFor="own-who">Who said it (optional)</label><input id="own-who" maxLength={60} value={who} onChange={(e) => setWho(e.target.value)} />
        <button className="btn dark full" disabled={!say.trim()}>Add it</button>
      </form>
    </Sheet>}
  </>;
}
