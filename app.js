const $=id=>document.getElementById(id);
const terms={crime:/murder|assault|theft|robbery|arrest|rape|fraud|కిడ్నాప్|హత్య|దొంగతనం|దాడి/i,politics:/minister|mla|government|election|party|political|మంత్రి|ప్రభుత్వం|ఎన్నిక/i,accident:/accident|crash|collision|fire|injured|fatal|road mishap|ప్రమాదం|మంటలు/i,corruption:/corruption|bribe|scam|embezzle|లంచం|అవినీతి/i,public:/protest|shortage|pollution|water crisis|strike|వ్యతిరేకత|నీటి సమస్య/i};
const places=["Andhra Pradesh","Amaravati","Visakhapatnam","Vijayawada","Guntur","Tirupati","Kurnool","Nellore","Kakinada","Rajahmundry","Kadapa","Anantapur","Srikakulam","Vizianagaram","Ongole","Machilipatnam","Eluru","Chittoor","Palnadu","Bapatla","Nandyal","Anakapalli"];
function esc(s=""){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function category(s){for(const [k,re] of Object.entries(terms))if(re.test(s))return k;return "other"}
async function load(){
 const status=$("status"),out=$("results");status.textContent="Loading reports…";out.innerHTML="";
 const q='("Andhra Pradesh" OR Amaravati OR Visakhapatnam OR Vijayawada OR Guntur OR Tirupati OR Kurnool) (crime OR accident OR corruption OR protest OR arrest OR scandal OR fire)';
 const url='https://api.gdeltproject.org/api/v2/doc/doc?query='+encodeURIComponent(q)+'&mode=ArtList&format=json&maxrecords=50&sort=DateDesc';
 try{
  const r=await fetch(url);if(!r.ok)throw Error("News service returned "+r.status);
  const data=await r.json();let rows=(data.articles||[]);
  const district=$("district").value,cat=$("category").value;
  rows=rows.filter(a=>{const s=(a.title||"")+" "+(a.domain||"")+" "+(a.sourcecountry||"");const relevant=places.some(p=>s.toLowerCase().includes(p.toLowerCase()))||/andhra/i.test(s);const dc=!district||((a.title||"").toLowerCase().includes(district.toLowerCase()));const c=category((a.title||"")+" "+(a.seendate||""));return relevant&&dc&&(!cat||c===cat)});
  if(!rows.length){status.textContent="No matching reports found. Try another district or refresh later.";return}
  status.textContent=rows.length+" matching reports · "+new Date().toLocaleString();
  out.innerHTML=rows.map(a=>`<article><div class="meta">${esc(a.domain||"News source")} · ${esc(a.seendate||"Recent")}</div><h2>${esc(a.title||"Untitled report")}</h2><p>Category: ${esc(category(a.title||""))}</p><a href="${esc(a.url||"#")}" target="_blank" rel="noopener">Read original report ↗</a></article>`).join("");
 }catch(e){status.textContent="Could not load news. Check your connection and try again. ("+e.message+")"}
}
$("refresh").addEventListener("click",load);
$("language").addEventListener("change",e=>{document.documentElement.lang=e.target.value;});
