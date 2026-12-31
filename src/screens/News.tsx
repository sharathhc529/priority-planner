import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';
import { MAX_CHANNELS, PARTS, canFind, findPlace, getChannels, getNews, getPlace, keepChannels, keepPlace, keptNews, locationAllowed, searchPlace, type Channels, type News, type Part, type Place, type Story } from '../news';

const ago = (t: number, now: number) => {
  const m = Math.max(1, Math.round((now - t) / 60_000));
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 2880 ? 'Yesterday' : `${Math.round(m / 1440)} days ago`;
};

const Card = ({ s, now }: { s: Story; now: number }) => (
  <a className="card story" href={s.url} target="_blank" rel="noreferrer noopener">
    <span>{s.title}</span>
    <small>{s.outlet}, {ago(s.at, now)}{s.others > 0 && ', '}{s.others > 0 && <b>also in {s.others} other{s.others > 1 && 's'}</b>}</small>
  </a>
);

function PlaceSheet({ close, pick, place }: { close: () => void; pick: (p: Place) => void; place: Place | null }) {
  const [text, setText] = useState('');
  const [found, setFound] = useState<Place[] | null>(null);
  const [state, setState] = useState<'' | 'finding' | 'refused' | 'failed'>('');
  const locate = async () => {
    setState('finding');
    try { pick(await findPlace()); } catch (e) { setState((e as GeolocationPositionError)?.code === 1 ? 'refused' : 'failed'); }
  };
  const look = async () => { try { setFound(await searchPlace(text.trim())); setState(''); } catch { setState('failed'); } };
  return (
    <Sheet label="Where you live" close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>Where you live</b></div>
      <div className="form">
        <button className="btn green full" disabled={state === 'finding'} onClick={() => void locate()}>{state === 'finding' ? 'Finding you…' : 'Use my location'}</button>
        {state === 'refused' && <p className="warn" role="alert">Location is off for this site. Type your city below instead.</p>}
        {state === 'failed' && <p className="warn" role="alert">That didn't work. Try again, or type your city below.</p>}
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim().length > 1) void look(); }}>
          <label className="lab" htmlFor="city">Or type your city</label>
          <div className="row"><input id="city" value={text} maxLength={60} onChange={(e) => setText(e.target.value)} placeholder={place?.city ?? 'Mysuru'} /><button className="btn">Find</button></div>
        </form>
        {found && (found.length ? <div className="list">{found.map((p, i) => <button className="btn full" key={i} onClick={() => pick(p)}>{[p.city, p.region, p.country].filter((v, j, a) => v && a.indexOf(v) === j).join(', ')}</button>)}</div> : <p>No city by that name. Check the spelling, or try the nearest big city.</p>)}
        <p>Only your city is remembered, and only on this device. To find it, your position is rounded to about 1 km and looked up by BigDataCloud. Typed cities are looked up by Open-Meteo.</p>
      </div>
    </Sheet>
  );
}

function ChannelSheet({ part, name, all, change, close }: { part: Part; name: string; all: Channels; change: (c: Channels) => void; close: () => void }) {
  const [text, setText] = useState('');
  const mine = all[part], full = mine.length >= MAX_CHANNELS, t = text.trim().replace(/\s+/g, ' ');
  const twice = mine.some((c) => c.toLowerCase() === t.toLowerCase());
  return (
    <Sheet label={`Your channels for ${name}`} close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>Your channels for {name}</b></div>
      <div className="form">
        {mine.map((c) => <div className="row chan" key={c}><span>{c}</span><button className="btn quiet small" aria-label={`Delete ${c}`} onClick={() => change({ ...all, [part]: mine.filter((x) => x !== c) })}>Delete</button></div>)}
        <form onSubmit={(e) => { e.preventDefault(); if (t.length > 1 && !full && !twice) { change({ ...all, [part]: [...mine, t] }); setText(''); } }}>
          <label className="lab" htmlFor="chan">Add a channel, topic or website</label>
          <div className="row"><input id="chan" value={text} maxLength={200} disabled={full} onChange={(e) => setText(e.target.value)} placeholder="NDTV, ISRO or bbc.com" /><button className="btn green" disabled={full || twice || t.length < 2}>Add</button></div>
        </form>
        <p>{full ? `That's all ${MAX_CHANNELS}. Delete one to add another.` : twice ? "That's already on your list." : `Up to ${MAX_CHANNELS}. Their 5 latest stories show first in this section. The list is remembered on this device.`}</p>
        <button className="btn full" onClick={close}>Done</button>
      </div>
    </Sheet>
  );
}

export function NewsScreen({ now, demo, openBell }: { now: number; demo?: boolean; openBell: () => void }) {
  const [place, setPlace] = useState(getPlace);
  const [mine, setMine] = useState(getChannels);
  const [news, setNews] = useState<News | null>(() => keptNews(getPlace(), getChannels()));
  const [state, setState] = useState<'' | 'loading' | 'failed'>('');
  const [sheet, setSheet] = useState<'place' | Part | null>(null);
  const turn = useRef(0);
  const load = useCallback(async () => {
    const mineNow = ++turn.current;
    setState('loading');
    // A slower answer for an earlier place or list is ignored.
    try { const n = await getNews(place, mine); if (mineNow === turn.current) { setNews(n); setState(''); } } catch { if (mineNow === turn.current) setState('failed'); }
  }, [place, mine]);
  useEffect(() => {
    if (demo) return;
    void load();
    const back = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [load, demo]);
  const change = (c: Channels) => { keepChannels(c); setMine(c); };
  const pick = useCallback((p: Place) => { keepPlace(p); setPlace((was) => (was && was.city === p.city && was.cc === p.cc ? was : p)); setSheet(null); }, []);
  // Someone who already allowed location gets the city they're in now, checked twice a day.
  useEffect(() => {
    const was = getPlace();
    if (demo || (was && (!was.auto || Date.now() - was.at < 43_200_000))) return;
    void locationAllowed().then((ok) => { if (ok) return findPlace().then(pick); }).catch(() => { /* the button is still there */ });
  }, [demo, pick]);

  if (demo) return <><Header icon="news" title="News" sub="What's going on" settings={openBell} /><p className="empty">News shows in the live app, not in this preview.</p></>;
  const title = { local: place?.city ?? 'Where you live', country: place?.country ?? 'Your country', world: 'World' };
  return <>
    <Header icon="news" title="News" sub={news ? `Updated ${ago(news.made, now)}` : 'The stories most outlets are covering'} settings={openBell}>
      <button className="btn small" disabled={state === 'loading'} onClick={() => void load()}>{state === 'loading' ? 'Loading…' : 'Refresh'}</button>
    </Header>
    {state === 'failed' && <p className="note warn" role="alert">{news ? "Couldn't get the latest, so some of this may be old." : "Couldn't load the news. Check your connection."}</p>}
    {place
      ? <p className="where">News for {place.city}, {place.country}. <button className="link" onClick={() => setSheet('place')}>Change</button></p>
      : <section className="card ask"><b>See news from where you live</b><p>Allow your location, or type your city.</p><button className="btn green full" onClick={() => setSheet('place')}>Choose my place</button></section>}
    <div className="news">{PARTS.filter((k) => place || k === 'world').map((k) => (
      <section key={k}>
        <h3>{title[k]}</h3>
        {canFind && <div className="srcs">
          {mine[k].map((c) => <span className="src" key={c}><span>{c}</span><button aria-label={`Delete ${c} from ${title[k]}`} onClick={() => change({ ...mine, [k]: mine[k].filter((x) => x !== c) })}><Icon name="close" /></button></span>)}
          {mine[k].length < MAX_CHANNELS && <button className="src srcadd" aria-label={`Add a channel to ${title[k]}`} onClick={() => setSheet(k)}><Icon name="plus" />{mine[k].length ? 'Add' : 'Add your channel'}</button>}
        </div>}
        <div className="list">
          {mine[k].length > 0 && <>
            <h4>From your channels</h4>
            {news?.own[k].map((s) => <Card key={s.url} s={s} now={now} />)}
            {!news?.own[k].length && state === 'loading' && <p className="empty">Loading…</p>}
            {news && mine[k].filter((c) => news.empty.includes(c)).map((c) => <p className="none" key={c}>Nothing recent from {c}. Try its website address.</p>)}
            <h4>Top stories</h4>
          </>}
          {news?.main[k].map((s) => <Card key={s.url} s={s} now={now} />)}
          {news && !news.main[k].length && state !== 'loading' && <p className="empty">Nothing found just now.</p>}
          {!news && state === 'loading' && <p className="empty">Loading…</p>}
        </div>
      </section>
    ))}</div>
    <p className="note">Headlines link to each outlet's own site. The main stories are the ones most outlets are covering.</p>
    {sheet === 'place' && <PlaceSheet place={place} close={() => setSheet(null)} pick={pick} />}
    {sheet && sheet !== 'place' && <ChannelSheet part={sheet} name={title[sheet]} all={mine} change={change} close={() => setSheet(null)} />}
  </>;
}
