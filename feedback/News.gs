/**
 * Finds headlines for the place and channels a reader chose. Returns only headline, outlet, time and link.
 * Nothing about the reader is kept. Results are shared for 20 minutes so feeds aren't read too often.
 */
const NEWS_DAILY_LIMIT = 6000;
// Countries where Google News has an English edition. Others are looked up by name.
const ENGLISH = 'AU BW CA ET GB GH IE IL IN KE LV MY NA NG NZ PH PK SG TZ UG US ZA ZW'.split(' ');
const OTHER = { IN: ['kn', 'hi', 'ta', 'te', 'ml', 'mr', 'bn'], DE: ['de'], AT: ['de'], FR: ['fr'], JP: ['ja'], ES: ['es'], IT: ['it'], NL: ['nl'], SE: ['sv'] };
const SKIP = /horoscope|zodiac|lottery|wordle|crossword|\bquiz\b|gold rate|gold price|petrol price|sponsored|box office|behead|dismember|\brap(e|ed|ist)\b|gang-?rape|molest|suicide/i;

function news(data) {
  const cc = /^[A-Z]{2}$/.test(data.cc) ? data.cc : '';
  const place = clean(data.place, 60).replace(/\s+/g, ' '), region = clean(data.region, 60).replace(/\s+/g, ' '), land = clean(data.land, 60).replace(/\s+/g, ' ');
  const own = data.own || {}, out = { ok: true };
  const ed = ENGLISH.indexOf(cc) >= 0 ? cc : 'US';
  const tail = 'hl=en-' + ed + '&gl=' + ed + '&ceid=' + ed + ':en';
  const base = 'https://news.google.com/rss';
  const search = (q) => base + '/search?q=' + encodeURIComponent(q) + '&' + tail;
  if (data.local && place) {
    let list = ed === cc ? read(base + '/headlines/section/geo/' + encodeURIComponent([place, region].filter(String).join(', ')) + '?' + tail) : [];
    if (list.length < 5) list = merge(list, read(search('"' + place.replace(/"/g, '') + '" ' + land + ' when:2d')));
    out.local = top(list);
  }
  if (data.country && (cc || land)) out.country = top(read(ed === cc ? base + '/headlines/section/topic/NATION?' + tail : search('"' + land.replace(/"/g, '') + '" when:1d')));
  out.own = {};
  ['local', 'country', 'world'].forEach((k) => {
    const names = (Array.isArray(own[k]) ? own[k] : []).slice(0, 5).map((n) => clean(n, 200)).filter(String);
    const lists = names.map((n) => {
      const cache = CacheService.getScriptCache(), key = 'c' + cc + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, n.toLowerCase()));
      const within = (l) => (l === 'en' ? channel(n, search) : channel(n, (q) => base + '/search?q=' + encodeURIComponent(q) + '&hl=' + l + '&gl=' + cc + '&ceid=' + cc + ':' + l));
      const known = cache.get(key);
      if (known) return within(known).list;
      // Outlets in other languages are only in that language's edition. Where it was found is remembered for 6 hours.
      const first = within('en');
      let hit = first.sure ? 'en' : '', list = first.list;
      (OTHER[cc] || []).forEach((l) => { if (hit) return; const r = within(l); if (r.sure || (!list.length && r.list.length)) { hit = l; list = r.list; } });
      if (list.length) cache.put(key, hit || 'en', 21600);
      return list;
    });
    // One from each channel in turn, so a busy one doesn't fill all five places.
    const mix = [];
    for (let i = 0; i < 5; i++) lists.forEach((l) => { if (l[i] && !mix.some((m) => m.url === l[i].url || m.title === l[i].title)) mix.push(l[i]); });
    out.own[k] = mix.slice(0, 5);
    names.forEach((n, i) => { if (!lists[i].length) (out.empty = out.empty || []).push(n); });
  });
  return out;
}

/** A channel can be a feed address, a website, or a name or topic. "sure" means the stories are its own. */
function channel(name, search) {
  const url = name.match(/^https?:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})(\/[^\s]*)?$/i);
  if (url && url[2] && url[2].length > 1) {
    const list = read('https://' + url[1] + url[2]);
    if (list.length) return { sure: true, list: newest(list) };
  }
  const site = url ? url[1] : (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(name) ? name : '');
  if (site) { const list = read(search('site:' + site.replace(/^www\./i, '') + ' when:3d')); return { sure: list.length > 0, list: newest(list) }; }
  const plain = name.replace(/["()]/g, ''), key = plain.toLowerCase().replace(/^the /, '');
  const list = read(search('"' + plain + '" when:3d'));
  const theirs = list.filter((s) => s.outlet.toLowerCase().replace(/^the /, '').indexOf(key) === 0);
  return theirs.length >= 2 ? { sure: true, list: newest(theirs) } : { sure: false, list: newest(list) };
}

function read(url) {
  const cache = CacheService.getScriptCache();
  const key = 'n' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, url));
  const kept = cache.get(key);
  if (kept) return JSON.parse(kept);
  let list = [];
  try {
    if (!underLimit('news', NEWS_DAILY_LIMIT)) return [];
    const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (res.getResponseCode() === 200) list = stories(res.getContentText().slice(0, 1500000));
  } catch (err) { console.warn('A feed could not be read'); }
  cache.put(key, JSON.stringify(list), list.length ? 1200 : 300);
  return list;
}

function stories(xml) {
  const home = plainText(tag(xml.split(/<(?:item|entry)[\s>]/)[0], 'title'));
  const now = Date.now(), out = [];
  (xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) || []).slice(0, 80).forEach((x) => {
    const source = plainText(tag(x, 'source'));
    let title = plainText(tag(x, 'title'));
    if (source && title.slice(-source.length - 3) === ' - ' + source) title = title.slice(0, -source.length - 3);
    const atom = x.match(/<link[^>]*href="([^"]+)"/);
    const link = plainText(tag(x, 'link')) || (atom ? plainText(atom[1]) : '');
    const at = Date.parse(plainText(tag(x, 'pubDate') || tag(x, 'published') || tag(x, 'updated') || tag(x, 'dc:date')));
    if (title.length < 12 || !/^https?:\/\/[\w.-]+\//.test(link) || !(at > now - 96 * 3600000 && at < now + 3600000) || SKIP.test(title)) return;
    // Google lists the other outlets on the same story inside the description.
    const others = source ? Math.max(0, (unescape_(tag(x, 'description')).match(/<li>/g) || []).length - 1) : 0;
    out.push({ title: title.slice(0, 220), outlet: (source || home).slice(0, 60), url: link.replace(/^http:/, 'https:').slice(0, 1200), at: at, others: others });
  });
  return out.slice(0, 40);
}
const newest = (l) => l.slice().sort((a, b) => b.at - a.at).slice(0, 5);
const merge = (a, b) => a.concat(b.filter((s) => !a.some((t) => t.title === s.title)));
/** The feed is already in order of importance. This keeps the fresh ones, with no outlet more than twice. */
function top(list) {
  const fresh = list.filter((s) => s.at > Date.now() - 48 * 3600000), pool = fresh.length >= 5 ? fresh : list, per = {}, out = [];
  pool.forEach((s) => { if (out.length < 5 && (per[s.outlet] = (per[s.outlet] || 0) + 1) <= 2) out.push(s); });
  pool.forEach((s) => { if (out.length < 5 && out.indexOf(s) < 0) out.push(s); });
  return out;
}
function tag(x, name) { const m = x.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>')); return m ? m[1] : ''; }
function unescape_(s) { return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(0x10ffff, parseInt(n, 16)))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(0x10ffff, Number(n)))).replace(/&amp;/g, '&'); }
function plainText(s) { return unescape_(unescape_(s)).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); }
