const $ = id => document.getElementById(id);
const CACHE_KEY = "apnm_news_cache_lang_v3";
const LAST_REQUEST_KEY = "apnm_last_request_v3";
const MIN_REQUEST_GAP_MS = 6000;
const RATE_LIMIT_COOLDOWN_MS = 60000;
const terms = {
  crime: /murder|assault|theft|robbery|arrest|rape|fraud|kidnap|కిడ్నాప్|హత్య|దొంగతనం|దాడి|హత్యలు|దోపిడీ/i,
  politics: /minister|mla|government|election|party|political|మంత్రి|ప్రభుత్వం|ఎన్నిక|ముఖ్యమంత్రి|మంత్రులు/i,
  accident: /accident|crash|collision|fire|injured|fatal|road mishap|ప్రమాదం|మంటలు|గాయాలు/i,
  corruption: /corruption|bribe|scam|embezzle|లంచం|అవినీతి|కుంభకోణం/i,
  public: /protest|shortage|pollution|water crisis|strike|వ్యతిరేకత|నీటి సమస్య|నిరసన/i
};
const apPlaces = ["Andhra Pradesh","Amaravati","Visakhapatnam","Vijayawada","Guntur","Tirupati","Kurnool","Nellore","Kakinada","Rajahmundry","Kadapa","Anantapur","Srikakulam","Vizianagaram","Ongole","Machilipatnam","Eluru","Chittoor","Palnadu","Bapatla","Nandyal","Anakapalli"];
const words = {
  en: {
    title:"Negative News Monitor", subtitle:"A keyword-based news monitor prototype",
    language:"Language", district:"District", allDistricts:"All Andhra Pradesh",
    category:"Category", allCategories:"All categories", crime:"Crime", politics:"Politics",
    accident:"Accidents", corruption:"Corruption", public:"Public issues", refresh:"Refresh news",
    disclaimer:"Prototype only. Keyword matching can miss relevant stories or classify reports incorrectly. Verify every story with its original publisher.",
    footer:"AP Negative News Monitor · Personal-use prototype",
    initial:"Tap Refresh news to load recent reports.", loading:"Requesting recent reports…",
    wait:"Please wait", seconds:"seconds before requesting news again. Saved results remain available.",
    rate:"The news provider is limiting requests. Please wait about one minute before trying again.",
    cached:"Showing saved reports because the news service could not be reached.",
    noResults:"No matching reports were returned. Try another district or check again later.",
    categoryText:"Category", read:"Read original report ↗", updated:"Updated"
  },
  te: {
    title:"ప్రతికూల వార్తల పర్యవేక్షణ", subtitle:"కీలక పదాల ఆధారిత వార్తల నమూనా",
    language:"భాష", district:"జిల్లా", allDistricts:"ఆంధ్రప్రదేశ్ మొత్తం",
    category:"వర్గం", allCategories:"అన్ని వర్గాలు", crime:"నేరాలు", politics:"రాజకీయాలు",
    accident:"ప్రమాదాలు", corruption:"అవినీతి", public:"ప్రజా సమస్యలు", refresh:"వార్తలను రిఫ్రెష్ చేయండి",
    disclaimer:"ఇది ప్రాథమిక నమూనా మాత్రమే. కీలక పదాల వడపోతలో వార్తలు తప్పిపోవచ్చు లేదా తప్పుగా వర్గీకరించబడవచ్చు. ప్రతి వార్తను అసలు ప్రచురణకర్త వద్ద ధృవీకరించండి.",
    footer:"ఏపీ ప్రతికూల వార్తల పర్యవేక్షణ · వ్యక్తిగత వినియోగ నమూనా",
    initial:"తాజా వార్తల కోసం ‘వార్తలను రిఫ్రెష్ చేయండి’ నొక్కండి.", loading:"తాజా వార్తలను పొందుతున్నాము…",
    wait:"దయచేసి", seconds:"సెకన్లు వేచి ఉండి మళ్లీ ప్రయత్నించండి. సేవ్ చేసిన వార్తలు అందుబాటులో ఉంటాయి.",
    rate:"వార్తల సేవ అభ్యర్థనలను పరిమితం చేసింది. దయచేసి ఒక నిమిషం తర్వాత ప్రయత్నించండి.",
    cached:"వార్తల సేవను చేరుకోలేకపోయాము. సేవ్ చేసిన వార్తలను చూపిస్తున్నాము.",
    noResults:"సరిపోలిన వార్తలు లభించలేదు. మరో జిల్లాను ఎంచుకోండి లేదా తర్వాత ప్రయత్నించండి.",
    categoryText:"వర్గం", read:"అసలు వార్త చదవండి ↗", updated:"నవీకరించిన సమయం"
  }
};
function lang(){ return $("language").value || "en"; }
function tr(key){ return words[lang()][key] || words.en[key] || key; }
function escapeHtml(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function classify(text=""){for(const [name,re] of Object.entries(terms))if(re.test(text))return name;return "other";}
function categoryLabel(key){return words[lang()][key] || key;}
function setLanguage(){
  const te=lang()==="te";
  document.documentElement.lang=te?"te":"en";
  $("regionLabel").textContent=te?"ఆంధ్రప్రదేశ్":"ANDHRA PRADESH";
  for(const [id,key] of [["appTitle","title"],["subtitle","subtitle"],["languageLabel","language"],["districtLabel","district"],["categoryLabel","category"],["refresh","refresh"],["disclaimer","disclaimer"],["footer","footer"]]) $(id).textContent=tr(key);
  $("district").options[0].text=tr("allDistricts");
  const cat=$("category");
  [...cat.options].forEach(o=>{if(!o.value)o.text=tr("allCategories");else o.text=categoryLabel(o.value);});
  const c=readCache();
  if(c && c.articles && (!c.language || c.language===lang())) render(filter(c.articles), te?"తెలుగు వార్తల కోసం భాషా వడపోత వర్తింపజేయబడింది.":"Language filter applied. Tap Refresh news for updated results.");
  else show(tr("initial"));
}
function readCache(){try{return JSON.parse(localStorage.getItem(CACHE_KEY)||"null");}catch{return null;}}
function show(s){$("status").textContent=s;}
function filter(rows){
  const d=$("district").value.toLowerCase(), c=$("category").value;
  return rows.filter(a=>{
    const text=(a.title||"")+" "+(a.domain||"")+" "+(a.sourcecountry||"");
    const ap=apPlaces.some(p=>text.toLowerCase().includes(p.toLowerCase()))||/andhra/i.test(text);
    return ap && (!d||text.toLowerCase().includes(d)) && (!c||classify(a.title||"")===c);
  });
}
function render(rows,note=""){
  const out=$("results");
  if(!rows.length){out.innerHTML="";show(note||tr("noResults"));return;}
  out.innerHTML=rows.map(a=>{
    const title=a.title||"Untitled report", cat=classify(title);
    const url=/^https?:\/\//i.test(a.url||"")?a.url:"#";
    return `<article><div class="meta">${escapeHtml(a.domain||"News source")} · ${escapeHtml(a.seendate||"Recent")}</div><h2>${escapeHtml(title)}</h2><p>${escapeHtml(tr("categoryText"))}: ${escapeHtml(categoryLabel(cat))}</p><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(tr("read"))}</a></article>`;
  }).join("");
  show(note||`${rows.length} ${lang()==="te"?"వార్తలు":"reports"}`);
}
async function loadNews(){
  const wait=Math.max(0,6000-(Date.now()-Number(localStorage.getItem(LAST_REQUEST_KEY)||0)));
  if(wait>0){show(`${tr("wait")} ${Math.ceil(wait/1000)} ${tr("seconds")}`);return;}
  const cached=readCache();
  if(sessionStorage.getItem("apnm_rate_limited")==="1" && Date.now()-Number(localStorage.getItem(LAST_REQUEST_KEY)||0)<RATE_LIMIT_COOLDOWN_MS){
    if(cached?.articles)render(filter(cached.articles),tr("rate"));else show(tr("rate"));return;
  }
  // GDELT searches translated text but filters results by the original publisher language.
  // Telugu results are original Telugu headlines; this does not translate English articles.
  const languageFilter=lang()==="te"?"sourcelang:telugu":"sourcelang:english";
  const query=`${languageFilter} ("Andhra Pradesh" OR Amaravati OR Visakhapatnam OR Vijayawada OR Guntur OR Tirupati OR Kurnool) (crime OR accident OR corruption OR protest OR arrest OR scandal OR fire)`;
  const url="https://api.gdeltproject.org/api/v2/doc/doc?query="+encodeURIComponent(query)+"&mode=ArtList&format=json&maxrecords=50&sort=DateDesc";
  localStorage.setItem(LAST_REQUEST_KEY,String(Date.now()));
  show(tr("loading"));
  try{
    const response=await fetch(url,{cache:"no-store"});
    const body=await response.text();
    if(response.status===429||/please limit requests|one every 5 seconds|rate.?limit/i.test(body)){
      sessionStorage.setItem("apnm_rate_limited","1");
      if(cached?.articles)render(filter(cached.articles),tr("rate"));else show(tr("rate"));return;
    }
    if(!response.ok)throw Error(`HTTP ${response.status}`);
    let data;try{data=JSON.parse(body);}catch{throw Error("Unexpected response from news provider");}
    const articles=Array.isArray(data.articles)?data.articles:[];
    if(!articles.length){if(cached?.articles)render(filter(cached.articles),tr("noResults"));else show(tr("noResults"));return;}
    localStorage.setItem(CACHE_KEY,JSON.stringify({language:lang(),savedAt:Date.now(),articles}));
    sessionStorage.removeItem("apnm_rate_limited");
    const found=filter(articles);
    render(found,`${tr("updated")} ${new Date().toLocaleTimeString()} · ${found.length}`);
  }catch(e){
    if(cached?.articles)render(filter(cached.articles),tr("cached"));
    else show((lang()==="te"?"వార్తలను లోడ్ చేయలేకపోయాము: ":"Could not load news: ")+(e.message||"Network error"));
  }
}
$("language").addEventListener("change",()=>{setLanguage();});
$("refresh").addEventListener("click",loadNews);
$("district").addEventListener("change",()=>{const c=readCache();if(c?.articles)render(filter(c.articles));});
$("category").addEventListener("change",()=>{const c=readCache();if(c?.articles)render(filter(c.articles));});
setLanguage();
