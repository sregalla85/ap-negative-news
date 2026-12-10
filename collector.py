
#!/usr/bin/env python3
"""Andhra Pradesh negative news collector. No artificial article-count cap."""

import json
import re
import time
import urllib.request
import urllib.parse
import urllib.error
import xml.etree.ElementTree as ET

from datetime import datetime, timezone, timedelta
from email.utils import parsedate_to_datetime
from html import unescape
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

HEADERS = {
    "User-Agent": "APNegativeNewsMonitor/2.0 (personal news reader)"
}

FEED_FILE = Path("news.json")
LOOKBACK_DAYS = 5

AP_TERMS = [
    "andhra pradesh", "amaravati", "visakhapatnam", "vizag",
    "vijayawada", "guntur", "tirupati", "kurnool", "nellore",
    "kakinada", "rajahmundry", "kadapa", "anantapur",
    "srikakulam", "vizianagaram", "ongole", "machilipatnam",
    "eluru", "chittoor", "palnadu", "bapatla", "nandyal",
    "అమరావతి", "విశాఖ", "విజయవాడ", "గుంటూరు", "తిరుపతి",
    "కర్నూలు", "నెల్లూరు", "కాకినాడ", "రాజమండ్రి", "కడప",
    "అనంతపురం", "శ్రీకాకుళం", "విజయనగరం", "ఒంగోలు",
    "ఏలూరు", "చిత్తూరు", "పల్నాడు", "బాపట్ల", "నంద్యాల",
    "ఆంధ్రప్రదేశ్", "ఏపీలో", "ఏపి"
]

NEG = re.compile(
    r"murder|assault|theft|robbery|arrest|rape|fraud|kidnap|"
    r"accident|crash|collision|fire|injur|death|died|dead|"
    r"corruption|bribe|scam|protest|shortage|pollution|strike|"
    r"crisis|violence|attack|crime|negligence|drought|flood|"
    r"cyclone|storm|heatwave|explosion|collapse|"
    r"వివాదం|కలకలం|మృతి|మరణం|హత్య|దాడి|దొంగతనం|చోరీ|"
    r"ప్రమాదం|గాయాలు|అవినీతి|లంచం|మోసం|కుంభకోణం|"
    r"నిరసన|ఆందోళన|ధర్నా|కాలుష్యం|నీటి ఎద్దడి|కేసు|"
    r"అరెస్ట్|అరెస్టు|కిడ్నాప్|దోపిడీ|అగ్ని ప్రమాదం|"
    r"నిర్లక్ష్యం|వరద|తుఫాను|కరువు|వడగాలులు|పేలుడు|"
    r"హింస|దుర్ఘటన|మోసగింపు",
    re.I
)

SOURCES = [
    {
        "name": "ABP Desam · Andhra Pradesh",
        "url": "https://telugu.abplive.com/andhra-pradesh/feed",
        "language": "te",
        "ap_section": True
    },
    {
        "name": "ABP Desam · Crime",
        "url": "https://telugu.abplive.com/crime/feed",
        "language": "te",
        "ap_section": False
    },
    {
        "name": "Andhra Jyothy",
        "url": "https://www.andhrajyothy.com/rss/feed.xml",
        "language": "te",
        "ap_section": False
    },
    {
        "name": "Eenadu · News sitemap",
        "url": "https://www.eenadu.net/sitemap-news.xml",
        "language": "te",
        "ap_section": False,
        "sitemap": True
    },
    {
        "name": "Sakshi · Google News",
        "url": "https://news.google.com/rss/search?q="
              + urllib.parse.quote("site:sakshi.com Andhra Pradesh when:3d")
              + "&hl=te&gl=IN&ceid=IN:te",
        "language": "te",
        "ap_section": True
    },
    {
        "name": "TV9 Telugu · Google News",
        "url": "https://news.google.com/rss/search?q="
              + urllib.parse.quote("site:tv9telugu.com Andhra Pradesh when:3d")
              + "&hl=te&gl=IN&ceid=IN:te",
        "language": "te",
        "ap_section": True
    },
    {
        "name": "NTV Telugu · Google News",
        "url": "https://news.google.com/rss/search?q="
              + urllib.parse.quote("site:ntvtelugu.com Andhra Pradesh when:3d")
              + "&hl=te&gl=IN&ceid=IN:te",
        "language": "te",
        "ap_section": True
    },
    {
        "name": "Andhra Prabha · Google News",
        "url": "https://news.google.com/rss/search?q="
              + urllib.parse.quote("site:prabhanews.com Andhra Pradesh when:3d")
              + "&hl=te&gl=IN&ceid=IN:te",
        "language": "te",
        "ap_section": True
    },
    {
        "name": "The Hindu · Andhra Pradesh",
        "url": "https://news.google.com/rss/search?q="
              + urllib.parse.quote(
                  "site:thehindu.com/news/national/andhra-pradesh when:3d"
              )
              + "&hl=en-IN&gl=IN&ceid=IN:en",
        "language": "en",
        "ap_section": True
    },
    {
        "name": "The Hans India · Andhra Pradesh",
        "url": "https://news.google.com/rss/search?q="
              + urllib.parse.quote("site:thehansindia.com Andhra Pradesh when:3d")
              + "&hl=en-IN&gl=IN&ceid=IN:en",
        "language": "en",
        "ap_section": True
    }
]

# Broader regional searches supplement publisher feeds.
REGIONS = [
    "Visakhapatnam OR Vizianagaram OR Srikakulam OR Anakapalli",
    "East Godavari OR West Godavari OR Kakinada OR Konaseema OR Eluru",
    "Guntur OR Vijayawada OR Krishna OR NTR OR Bapatla OR Palnadu OR Prakasam",
    "Kurnool OR Nandyal OR Anantapur OR Kadapa OR Chittoor OR Tirupati OR Nellore"
]

EN_NEGATIVE = (
    "murder OR crime OR accident OR corruption OR protest OR "
    "violence OR fraud OR arrest OR flood OR cyclone OR negligence"
)

TE_NEGATIVE = (
    "హత్య OR దాడి OR ప్రమాదం OR అవినీతి OR నిరసన OR "
    "మోసం OR అరెస్ట్ OR వరద OR తుఫాను OR నిర్లక్ష్యం"
)

for region in REGIONS:
    for language, terms, hl, ceid in [
        ("en", EN_NEGATIVE, "en-IN", "IN:en"),
        ("te", TE_NEGATIVE, "te", "IN:te")
    ]:
        query = f"({region}) ({terms}) when:3d"
        SOURCES.append({
            "name": f"Google News · Regional search · {language}",
            "url": (
                "https://news.google.com/rss/search?q="
                + urllib.parse.quote(query)
                + f"&hl={hl}&gl=IN&ceid={ceid}"
            ),
            "language": language,
            "ap_section": True
        })


def clean(value):
    return re.sub(
        r"\s+", " ",
        unescape(re.sub(r"<[^>]+>", " ", value or ""))
    ).strip()


def parse_date(value):
    if not value:
        return None

    try:
        result = parsedate_to_datetime(value)
        if result.tzinfo is None:
            result = result.replace(tzinfo=timezone.utc)
        return result.astimezone(timezone.utc)
    except Exception:
        pass

    try:
        result = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if result.tzinfo is None:
            result = result.replace(tzinfo=timezone.utc)
        return result.astimezone(timezone.utc)
    except Exception:
        return None


def fetch(url):
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=20) as response:
        return response.read()


def parse_source(source):
    root = ET.fromstring(fetch(source["url"]))
    items = []

    if source.get("sitemap"):
        for node in root.findall(".//{*}url"):
            link = node.findtext("{*}loc", "")
            title = node.findtext(
                ".//{http://www.google.com/schemas/sitemap-news/0.9}title",
                ""
            )
            published = node.findtext(
                ".//{http://www.google.com/schemas/sitemap-news/0.9}publication_date",
                ""
            )
            if title and link:
                items.append((title, link, published, ""))

    else:
        for node in root.findall(".//{*}item"):
            title = node.findtext("{*}title", "")
            link = node.findtext("{*}link", "")
            published = node.findtext("{*}pubDate", "")
            description = node.findtext("{*}description", "")

            if title and link:
                items.append((title, link, published, description))

        if not items:
            for node in root.findall(".//{*}entry"):
                title = node.findtext("{*}title", "")
                link_node = node.find("{*}link")
                link = link_node.attrib.get("href", "") if link_node is not None else ""
                published = (
                    node.findtext("{*}published", "")
                    or node.findtext("{*}updated", "")
                )
                description = node.findtext("{*}summary", "")

                if title and link:
                    items.append((title, link, published, description))

    return items


def article_key(url):
    parts = urlsplit(url)
    return urlunsplit((
        parts.scheme.lower(),
        parts.netloc.lower(),
        parts.path.rstrip("/"),
        "",
        ""
    ))


def load_previous():
    if not FEED_FILE.exists():
        return []

    try:
        data = json.loads(FEED_FILE.read_text(encoding="utf-8"))
        return data.get("articles", [])
    except Exception:
        return []


now = datetime.now(timezone.utc)
cutoff = now - timedelta(days=LOOKBACK_DAYS)

# Keep recent articles from previous runs so rolling RSS feeds
# do not make previously collected reports disappear.
collected = {}
for article in load_previous():
    published = parse_date(article.get("published", ""))
    collected_at = parse_date(article.get("collected_at", ""))

    effective_date = published or collected_at

    if effective_date and effective_date >= cutoff:
        url = article.get("url", "")
        if url.startswith("http"):
            collected[article_key(url)] = article

errors = []
successful_sources = 0

for source in SOURCES:
    try:
        items = parse_source(source)
        successful_sources += 1

        for title, url, pub, description in items:
            title = clean(title)
            description = clean(description)

            if not title or not url.startswith("http"):
                continue

            published_date = parse_date(pub)

            if published_date and published_date < cutoff:
                continue

            text = title + " " + description

            if not source["ap_section"]:
                if not any(term in text.lower() for term in AP_TERMS):
                    continue

            if not NEG.search(text):
                continue

            key = article_key(url)

            article = {
                "title": title,
                "summary": description[:600],
                "url": url,
                "source": source["name"],
                "published": (
                    published_date.isoformat(timespec="seconds")
                    if published_date else "Recent"
                ),
                "language": source["language"],
                "collected_at": now.isoformat(timespec="seconds")
            }

            # Keep the newest version of a duplicate article.
            collected[key] = article

    except Exception as error:
        errors.append({
            "source": source["name"],
            "error": str(error)[:250]
        })

    time.sleep(0.3)


articles = list(collected.values())


def sort_date(article):
    return (
        parse_date(article.get("published", ""))
        or parse_date(article.get("collected_at", ""))
        or datetime.min.replace(tzinfo=timezone.utc)
    )


articles.sort(key=sort_date, reverse=True)

output = {
    "updated": now.isoformat(timespec="seconds"),
    "count": len(articles),
    "articles": articles,
    "sources_checked": len(SOURCES),
    "sources_successful": successful_sources,
    "source_errors": errors
}

FEED_FILE.write_text(
    json.dumps(output, ensure_ascii=False, indent=2),
    encoding="utf-8"
)

print("Collection completed")
print("Sources checked:", len(SOURCES))
print("Sources successful:", successful_sources)
print("Source errors:", len(errors))
print("Articles retained:", len(articles))

for error in errors:
    print("SOURCE ERROR:", error["source"], error["error"])
