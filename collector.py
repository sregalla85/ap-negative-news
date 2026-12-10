#!/usr/bin/env python3
"""Fetch public RSS/news-sitemap headlines; store headline metadata and source links only."""
import json, re, time, urllib.request, urllib.parse, xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from email.utils import parsedate_to_datetime
from html import unescape
from pathlib import Path

HEADERS={'User-Agent':'APNegativeNewsMonitor/1.0 (personal news reader; contact via repository issues)'}
AP_TERMS=['andhra pradesh','amaravati','visakhapatnam','vizag','vijayawada','guntur','tirupati','kurnool','nellore','kakinada','rajahmundry','kadapa','anantapur','srikakulam','vizianagaram','ongole','machilipatnam','eluru','chittoor','palnadu','bapatla','nandyal','అమరావతి','విశాఖ','విజయవాడ','గుంటూరు','తిరుపతి','కర్నూలు','నెల్లూరు','కాకినాడ','రాజమండ్రి','కడప','అనంతపురం','శ్రీకాకుళం','విజయనగరం','ఒంగోలు','ఏలూరు','చిత్తూరు','పల్నాడు','బాపట్ల','నంద్యాల','ఆంధ్రప్రదేశ్','ఏపీలో','ఏపి']
NEG=re.compile(r'murder|assault|theft|robbery|arrest|rape|fraud|kidnap|accident|crash|collision|fire|injur|death|died|corruption|bribe|scam|protest|shortage|pollution|strike|crisis|వివాదం|కలకలం|మృతి|మరణం|హత్య|దాడి|దొంగతనం|చోరీ|ప్రమాదం|గాయాలు|అవినీతి|లంచం|మోసం|కుంభకోణం|నిరసన|ఆందోళన|ధర్నా|కాలుష్యం|నీటి ఎద్దడి|కేసు|అరెస్ట్|అరెస్టు|కిడ్నాప్|దోపిడీ|అగ్ని ప్రమాదం',re.I)
# The ABP Andhra Pradesh and crime feeds are official publisher RSS endpoints.
SOURCES=[
 {'name':'ABP Desam · Andhra Pradesh','url':'https://telugu.abplive.com/andhra-pradesh/feed','language':'te','ap_section':True},
 {'name':'ABP Desam · Crime','url':'https://telugu.abplive.com/crime/feed','language':'te','ap_section':False},
 {'name':'Andhra Jyothy','url':'https://www.andhrajyothy.com/rss/feed.xml','language':'te','ap_section':False},
 {'name':'Eenadu · News sitemap','url':'https://www.eenadu.net/sitemap-news.xml','language':'te','ap_section':False,'sitemap':True},
 {'name':'Sakshi · Google News index','url':'https://news.google.com/rss/search?q='+urllib.parse.quote('site:sakshi.com Andhra Pradesh when:3d')+'&hl=te&gl=IN&ceid=IN:te','language':'te','ap_section':True},
 {'name':'TV9 Telugu · Google News index','url':'https://news.google.com/rss/search?q='+urllib.parse.quote('site:tv9telugu.com Andhra Pradesh when:3d')+'&hl=te&gl=IN&ceid=IN:te','language':'te','ap_section':True},
 {'name':'NTV Telugu · Google News index','url':'https://news.google.com/rss/search?q='+urllib.parse.quote('site:ntvtelugu.com Andhra Pradesh when:3d')+'&hl=te&gl=IN&ceid=IN:te','language':'te','ap_section':True},
 {'name':'Andhra Prabha · Google News index','url':'https://news.google.com/rss/search?q='+urllib.parse.quote('site:prabhanews.com Andhra Pradesh when:3d')+'&hl=te&gl=IN&ceid=IN:te','language':'te','ap_section':True},
 {'name':'The Hindu · Andhra Pradesh','url':'https://news.google.com/rss/search?q='+urllib.parse.quote('site:thehindu.com/news/national/andhra-pradesh when:3d')+'&hl=en-IN&gl=IN&ceid=IN:en','language':'en','ap_section':True},
 {'name':'The Hans India · Andhra Pradesh','url':'https://news.google.com/rss/search?q='+urllib.parse.quote('site:thehansindia.com Andhra Pradesh when:3d')+'&hl=en-IN&gl=IN&ceid=IN:en','language':'en','ap_section':True},
]
def clean(s): return re.sub(r'\s+',' ',unescape(re.sub(r'<[^>]+>',' ',s or ''))).strip()
def dateval(s):
 try:
  d=parsedate_to_datetime(s)
  if d.tzinfo is None:d=d.replace(tzinfo=timezone.utc)
  return d.astimezone(timezone.utc)
 except Exception:return None
def fetch(url):
 req=urllib.request.Request(url,headers=HEADERS)
 with urllib.request.urlopen(req,timeout=25) as r:return r.read()
def parse_source(src):
 root=ET.fromstring(fetch(src['url']))
 items=[]
 if src.get('sitemap'):
  ns={'n':'http://www.google.com/schemas/sitemap-news/0.9'}
  for node in root.findall('.//{*}url'):
   loc=node.findtext('{*}loc',''); title=node.findtext('.//{http://www.google.com/schemas/sitemap-news/0.9}title','')
   pub=node.findtext('.//{http://www.google.com/schemas/sitemap-news/0.9}publication_date','')
   if title and loc:items.append((title,loc,pub,''))
 else:
  for node in root.findall('.//item'):
   title=node.findtext('title','');link=node.findtext('link','');pub=node.findtext('pubDate','');desc=node.findtext('description','')
   if title and link:items.append((title,link,pub,desc))
  if not items:
   ns={'a':'http://www.w3.org/2005/Atom'}
   for node in root.findall('.//a:entry',ns):
    title=node.findtext('a:title','',ns);link=node.find('a:link',ns);href=link.attrib.get('href','') if link is not None else '';pub=node.findtext('a:published','',ns) or node.findtext('a:updated','',ns)
    if title and href:items.append((title,href,pub,''))
 return items
now=datetime.now(timezone.utc); cutoff=now-timedelta(days=5); collected={}; errors=[]
for src in SOURCES:
 try:
  for title,url,pub,desc in parse_source(src):
   title=clean(title);desc=clean(desc);dt=dateval(pub)
   if dt and dt<cutoff:continue
   hay=(title+' '+desc).lower()
   if not src['ap_section'] and not any(x in hay for x in AP_TERMS):continue
   if not NEG.search(title+' '+desc):continue
   if not url.startswith('http'):continue
   key=url.split('?')[0].rstrip('/').lower()
   collected[key]={'title':title,'summary':desc[:260],'url':url,'source':src['name'],'published':dt.isoformat(timespec='minutes') if dt else 'Recent','language':src['language']}
 except Exception as e:errors.append({'source':src['name'],'error':str(e)[:180]})
articles=sorted(collected.values(),key=lambda x:x['published'],reverse=True)[:300]
Path('news.json').write_text(json.dumps({'updated':now.isoformat(timespec='seconds'),'count':len(articles),'articles':articles,'source_errors':errors},ensure_ascii=False,indent=2),encoding='utf-8')
print(f'Collected {len(articles)} reports; {len(errors)} source errors')
for e in errors:print('SOURCE ERROR:',e['source'],e['error'])
