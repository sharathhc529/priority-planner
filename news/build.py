"""Makes news.json: the 5 hottest Bengaluru, India and world stories. Keeps only headline, outlet, time and link."""
import html, json, re, sys, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

FEEDS = {
    "local": [
        ("The Hindu", "https://www.thehindu.com/news/cities/bangalore/feeder/default.rss"),
        ("The Hindu", "https://www.thehindu.com/news/national/karnataka/feeder/default.rss"),
        ("Times of India", "https://timesofindia.indiatimes.com/rssfeeds/-2128833038.cms"),
        ("Hindustan Times", "https://www.hindustantimes.com/feeds/rss/cities/bengaluru-news/rssfeed.xml"),
    ],
    "country": [
        ("The Hindu", "https://www.thehindu.com/news/national/feeder/default.rss"),
        ("Times of India", "https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms"),
        ("Hindustan Times", "https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml"),
        ("NDTV", "https://feeds.feedburner.com/ndtvnews-india-news"),
    ],
    "world": [
        ("BBC", "https://feeds.bbci.co.uk/news/world/rss.xml"),
        ("The Guardian", "https://www.theguardian.com/world/rss"),
        ("Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml"),
        ("DW", "https://rss.dw.com/rdf/rss-en-world"),
        ("New York Times", "https://rss.nytimes.com/services/xml/rss/nyt/World.xml"),
        ("The Hindu", "https://www.thehindu.com/news/international/feeder/default.rss"),
    ],
}
MAX_AGE = 36  # hours
# Not news: games, stars, prices and running pages. The most graphic crimes are left out too.
SKIP = re.compile(r"horoscope|zodiac|lottery|wordle|crossword|quiz|gold rate|gold price|petrol price|sponsored|in pictures|photos? of the day|live updates?|live blog|newswrap|top news of|morning digest|evening wrap|web series|box office|what we know|podcast|cartoon|behead|dismember|\brap(?:e|ed|ist)\b|gang-?rape|molest|suicide", re.I)
STOP = set("the a an and or of to in on for with at by from as is are was were be been after before over under amid into out up down off its his her their he she it they who what why how when where this that these those not no new says say said will would could may can has have had more than about against between during first two three one year years day days india indian bengaluru bangalore karnataka world news today man woman people police court govt government minister".split())


def words(title):
    out = set()
    for w in re.findall(r"[a-z0-9']+", title.lower()):
        w = w.replace("'s", "").strip("'")
        if len(w) > 2 and w not in STOP:
            out.add(w[:-1] if w.endswith("s") and len(w) > 4 else w)
    return out


def alike(a, b):
    both = len(a & b)
    return both >= 3 or (both >= 2 and both / max(1, min(len(a), len(b))) >= 0.4)


def read(outlet, url, now):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; PriorityPlannerNews/1.0)", "Accept": "application/rss+xml, application/xml, text/xml, */*"})
    with urllib.request.urlopen(req, timeout=20) as res:
        raw = res.read(4_000_000)
    if b"<!ENTITY" in raw:
        raise ValueError("unexpected document type")
    stories = []
    for item in ET.fromstring(raw).iter():
        if item.tag.split("}")[-1] != "item":
            continue
        got = {}
        for c in item:
            # Some feeds have a second, empty link. The first real value counts.
            if (c.text or "").strip():
                got.setdefault(c.tag.split("}")[-1], c.text.strip())
        title = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html.unescape(got.get("title", "")))).strip()
        link = got.get("link", "")
        when = got.get("pubDate") or got.get("date") or ""
        try:
            at = parsedate_to_datetime(when) if "," in when else datetime.fromisoformat(when.replace("Z", "+00:00"))
            at = at if at.tzinfo else at.replace(tzinfo=timezone.utc)
        except (ValueError, TypeError):
            continue
        age = (now - at).total_seconds() / 3600
        if not (20 <= len(title) <= 220) or not re.match(r"https?://[\w.-]+/", link) or SKIP.search(title) or not (-1 < age < MAX_AGE):
            continue
        stories.append({"title": title, "outlet": outlet, "url": link.replace("http://", "https://", 1), "at": at, "age": max(0, age), "words": words(title)})
    return stories


def hottest(stories, taken, want=5):
    """Groups reports of the same event. The more outlets carry it, and the newer it is, the hotter."""
    groups = []
    for s in sorted(stories, key=lambda s: s["age"]):
        for g in groups:
            if any(alike(s["words"], m["words"]) for m in g):
                g.append(s)
                break
        else:
            groups.append([s])
    def heat(g):
        return 3 * len({m["outlet"] for m in g}) + 0.5 * min(4, len(g)) - min(m["age"] for m in g) / 8
    picked, per = [], {}
    for strict in (True, False):
        for g in sorted(groups, key=heat, reverse=True):
            lead = min(g, key=lambda m: (m["age"], len(m["title"])))
            # Prefer a mix of outlets, unless that leaves too few.
            if len(picked) == want or any(alike(lead["words"], t) for t in taken) or (strict and per.get(lead["outlet"], 0) >= 2):
                continue
            picked.append({"title": lead["title"], "outlet": lead["outlet"], "url": lead["url"], "at": int(lead["at"].timestamp() * 1000), "others": len({m["outlet"] for m in g} - {lead["outlet"]})})
            per[lead["outlet"]] = per.get(lead["outlet"], 0) + 1
            taken.append(lead["words"])
    return picked


def main(get=read):
    now, taken, out = datetime.now(timezone.utc), [], {}
    for section, feeds in FEEDS.items():
        stories = []
        for outlet, url in feeds:
            try:
                got = get(outlet, url, now)
                print(f"{section}: {outlet} {len(got)}")
                stories += got
            except Exception as e:
                print(f"{section}: {outlet} skipped, {type(e).__name__}: {str(e)[:120]}")
        out[section] = hottest(stories, taken)
        for s in out[section]:
            print("   ", s["others"] + 1, s["outlet"], "|", s["title"])
    if any(len(v) < 3 for v in out.values()):
        sys.exit("Too few stories, so the last good news stays up.")
    with open("news.json", "w", encoding="utf-8") as f:
        json.dump({"made": int(now.timestamp() * 1000), **out}, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
