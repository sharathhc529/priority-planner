import { plain, Rich } from '../Rich';
import { useEffect, useState } from 'react';
import type { Quad } from '../types';
import { BOXES, boxOf, builtIn } from '../boxes';
import type { ScreenProps } from '../App';
import { dueText } from '../logic';
import { cleanTag, has, MAX_TAG, rememberTag, sameTag, tagsOf, without, withTag } from '../tags';
import { Boxes, OneBox } from './Boxes';
import { Dot } from '../TagPicker';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { TaskRow } from '../TaskRow';

/** Tasks by the part of life they belong to. */
export function TagsScreen(p: ScreenProps) {
  const { tag, tags, openTag } = p, [box, setBox] = useState<Quad | null>(null);
  // Opening one of your own tags from anywhere leaves the built-in one.
  useEffect(() => { if (tag) setBox(null); }, [tag]);
  if (box) return <>
    <Header icon="tags" title={boxOf(box).name} sub={boxOf(box).hint} settings={p.openBell} add={() => p.a.setForm({ quad: box })} />
    <div className="chips"><button onClick={() => setBox(null)}>All tags</button>{BOXES.map((b) => <button key={b.q} aria-pressed={b.q === box} onClick={() => setBox(b.q)}><i className="dot" style={{ background: b.colour }} />{b.name}</button>)}</div>
    <OneBox {...p} q={box} />
  </>;
  return tag && tags.some((t) => sameTag(t, tag)) ? <OneTag key={tag} {...p} tag={tag} /> : <AllTags {...p} openTag={openTag} see={(q) => { setBox(q); scrollTo(0, 0); }} />;
}

function AllTags({ v, now, a, tags, openTag, openBell, see }: ScreenProps & { see: (q: Quad) => void }) {
  const [text, setText] = useState('');
  const [all, setAll] = useState(false);
  const open = [...v.priority, ...v.stored], loose = open.filter((t) => !tagsOf(t).length);
  const name = cleanTag(text), fixed = builtIn(name), taken = fixed || tags.some((t) => sameTag(t, name));
  return <>
    <Header icon="tags" title="Tags" sub="What matters, and where it belongs." settings={openBell} add={() => a.setForm({})} />
    <h3 className="withicon"><span><Icon name="lock" />Built in</span><small>Drag a task between them</small></h3>
    <Boxes v={v} now={now} a={a} see={see} />
    <h3>Your tags {tags.length > 0 && <small>{tags.length}</small>}</h3>
    <div className="tagcards">{tags.map((tag) => {
      const o = open.filter((t) => has(t, tag)).length, d = v.done.filter((t) => has(t, tag)).length;
      return (
        <button className="card tagcard" key={tag} onClick={() => openTag(tag)}>
          <span className="name"><Dot tag={tag} />{tag}</span><b>{o}</b><small>{o === 1 ? 'open task' : 'open tasks'}{d > 0 && `, ${d} done`}</small>
        </button>
      );
    })}</div>
    <form className="row addtag" onSubmit={(e) => { e.preventDefault(); if (name && !taken) { rememberTag(name); setText(''); a.setToast({ text: `“${name}” added` }); } }}>
      <input aria-label="New tag" placeholder="New tag, such as Family" maxLength={MAX_TAG} value={text} onChange={(e) => setText(e.target.value)} /><button className="btn dark" disabled={!name || taken}>Add</button>
    </form>
    {taken && name && <p className="warn">{fixed ? 'That is one of the built-in tags.' : 'You already have that tag.'}</p>}
    {loose.length > 0 && <section>
      <h3>No tag yet <small>{loose.length}</small></h3>
      <div className="list">{(all ? loose : loose.slice(0, 5)).map((t) => (
        <div className="card untagged" key={t.id}>
          <button className="title" onClick={() => a.setForm({ task: t })}><Rich text={t.title} /></button>
          <div className="chips" role="group" aria-label={`Tag ${plain(t.title)}`}>{tags.map((tag) => <button key={tag} onClick={() => a.tag(t, withTag(tagsOf(t), tag), `Tagged ${tag}`)}><Dot tag={tag} />{tag}</button>)}</div>
        </div>
      ))}{!all && loose.length > 5 && <button className="dashed" onClick={() => setAll(true)}>Show all {loose.length}</button>}</div>
    </section>}
    {!open.length && <p className="empty">Add a task and give it a tag to see it here.</p>}
  </>;
}

function OneTag({ v, now, a, tag, openTag, tags, openBell, go }: ScreenProps & { tag: string }) {
  const [edit, setEdit] = useState<string | null>(null);
  const top = v.priority.filter((t) => has(t, tag)), rest = v.stored.filter((t) => has(t, tag)), away = v.archive.filter((t) => has(t, tag)), done = v.done.filter((t) => has(t, tag)).length;
  const name = cleanTag(edit ?? ''), fixed = builtIn(name), taken = fixed || (!sameTag(name, tag) && tags.some((t) => sameTag(t, name))), using = top.length + rest.length + away.length;
  const row = (t: typeof top[0]) => <TaskRow key={t.id} t={t} now={now} a={a} plain meta={t.due ? <span className="warn">{dueText(t.due, now)}</span> : undefined}><button className="mini" aria-label={`Take ${tag} off ${plain(t.title)}`} title={`Take off ${tag}`} onClick={() => a.tag(t, without(tagsOf(t), tag), `${tag} taken off`)}><Icon name="close" /></button></TaskRow>;
  return <>
    <Header icon="tags" title={tag} sub={`${top.length + rest.length} open, ${done} done`} settings={openBell} add={() => a.setForm({ tags: [tag] })} />
    <div className="chips"><button onClick={() => openTag(null)}>All tags</button>{tags.map((t) => <button key={t} aria-pressed={sameTag(t, tag)} onClick={() => openTag(t)}><Dot tag={t} />{t}</button>)}</div>
    {top.length > 0 && <section><h3>Priority <small>{top.length}</small></h3><div className="list">{top.map(row)}</div></section>}
    {rest.length > 0 && <section><h3>Not in Priority <small>{rest.length}</small></h3><div className="list">{rest.map(row)}</div></section>}
    {away.length > 0 && <section><h3>Archive <small>{away.length}</small></h3><div className="list">{away.map(row)}</div></section>}
    {!top.length && !rest.length && <button className="dashed tall" onClick={() => a.setForm({ tags: [tag] })}><Icon name="plus" />Add a task to {tag}</button>}
    {done > 0 && <button className="link left" onClick={() => go('report')}>See what's done</button>}
    {edit === null ? <div className="row manage"><button className="btn small" onClick={() => setEdit(tag)}>Rename tag</button><button className="btn small quiet" disabled={using > 0} onClick={() => { a.dropTag(tag); openTag(null); }}>Delete tag</button></div>
      : <form className="row addtag" onSubmit={(e) => { e.preventDefault(); if (name && !taken) { a.renameTag(tag, name); openTag(name); } }}>
        <input aria-label="Tag name" autoFocus maxLength={MAX_TAG} value={edit} onChange={(e) => setEdit(e.target.value)} /><button type="button" className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn dark" disabled={!name || taken}>Save</button></form>}
    {taken && <p className="warn">{fixed ? 'That is one of the built-in tags.' : 'You already have that tag.'}</p>}
    {edit === null && <small>{using ? `${using} open task${using > 1 ? 's use' : ' uses'} this tag. It can be deleted once none do. Tap × on a task to take the tag off.` : done ? 'No open task uses it, so it can be deleted. Finished tasks stay, without the tag.' : 'No task uses it, so it can be deleted.'}</small>}
  </>;
}
