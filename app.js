const $ = (id) => document.getElementById(id);

const CACHE_KEY = "apnm_news_cache_v2";
const LAST_REQUEST_KEY = "apnm_last_request_v2";
const MIN_REQUEST_GAP_MS = 6000;
const RATE_LIMIT_COOLDOWN_MS = 60000;

const terms = {
  crime: /murder|assault|theft|robbery|arrest|rape|fraud|kidnap|కిడ్నాప్|హత్య|దొంగతనం|దాడి/i,
  politics: /minister|mla|government|election|party|political|మంత్రి|ప్రభుత్వం|ఎన్నిక/i,
  accident: /accident|crash|collision|fire|injured|fatal|road mishap|ప్రమాదం|మంటలు/i,
  corruption: /corruption|bribe|scam|embezzle|లంచం|అవినీతి/i,
  public: /protest|shortage|pollution|water crisis|strike|వ్యతిరేకత|నీటి సమస్య/i
};
const apPlaces = [
  "Andhra Pradesh","Amaravati","Visakhapatnam","Vijayawada","Guntur","Tirupati",
  "Kurnool","Nellore","Kakinada","Rajahmundry","Kadapa","Anantapur",
  "Srikakulam","Vizianagaram","Ongole","Machilipatnam","Eluru","Chittoor",
  "Palnadu","Bapatla","Nandyal","Anakapalli"
];

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}
function classify(text = "") {
  for (const [name, re] of Object.entries(terms)) if (re.test(text)) return name;
  return "other";
}
function getCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); }
  catch { return null; }
}
function showStatus(message) { $("status").textContent = message; }
function renderArticles(rows, note = "") {
  const out = $("results");
  if (!rows || !rows.length) {
    out.innerHTML = "";
    showStatus(note || "No saved articles yet. Try again later.");
    return;
  }
  out.innerHTML = rows.map(a => {
    const title = a.title || "Untitled report";
    const category = classify(title);
    const url = /^https?:\/\//i.test(a.url || "") ? a.url : "#";
    return `<article>
      <div class="meta">${escapeHtml(a.domain || "News source")} · ${escapeHtml(a.seendate || "Recent")}</div>
      <h2>${escapeHtml(title)}</h2>
      <p>Category: ${escapeHtml(category)}</p>
      <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Read original report ↗</a>
    </article>`;
  }).join("");
  showStatus(note || `${rows.length} saved reports shown.`);
}
function filterArticles(rows) {
  const district = $("district").value.trim().toLowerCase();
  const categoryFilter = $("category").value;
  return rows.filter(a => {
    const text = `${a.title || ""} ${a.domain || ""} ${a.sourcecountry || ""}`;
    const inAp = apPlaces.some(p => text.toLowerCase().includes(p.toLowerCase())) ||
                 /andhra/i.test(text);
    const inDistrict = !district || text.toLowerCase().includes(district);
    const matchesCategory = !categoryFilter || classify(a.title || "") === categoryFilter;
    return inAp && inDistrict && matchesCategory;
  });
}
function waitTimeRemaining() {
  const last = Number(localStorage.getItem(LAST_REQUEST_KEY) || 0);
  return Math.max(0, MIN_REQUEST_GAP_MS - (Date.now() - last));
}
async function loadNews() {
  const cache = getCache();
  const wait = waitTimeRemaining();

  if (cache && Array.isArray(cache.articles)) {
    renderArticles(filterArticles(cache.articles), "Showing saved results. Checking for newer reports…");
  } else {
    $("results").innerHTML = "";
    showStatus("Connecting to the news service…");
  }

  if (wait > 0) {
    showStatus(`Please wait ${Math.ceil(wait / 1000)} seconds before requesting news again. Saved results remain available.`);
    return;
  }

  const last = Number(localStorage.getItem(LAST_REQUEST_KEY) || 0);
  if (last && Date.now() - last < RATE_LIMIT_COOLDOWN_MS && sessionStorage.getItem("apnm_rate_limited") === "1") {
    showStatus("The news provider recently limited requests. Please try again in about one minute. Saved results remain available.");
    return;
  }

  const query = '("Andhra Pradesh" OR Amaravati OR Visakhapatnam OR Vijayawada OR Guntur OR Tirupati OR Kurnool) (crime OR accident OR corruption OR protest OR arrest OR scandal OR fire)';
  const url = "https://api.gdeltproject.org/api/v2/doc/doc?query=" +
    encodeURIComponent(query) + "&mode=ArtList&format=json&maxrecords=50&sort=DateDesc";

  localStorage.setItem(LAST_REQUEST_KEY, String(Date.now()));
  showStatus("Requesting recent reports…");
  try {
    const response = await fetch(url, { method: "GET", cache: "no-store" });
    const body = await response.text();

    if (response.status === 429 || /please limit requests|one every 5 seconds|rate.?limit/i.test(body)) {
      sessionStorage.setItem("apnm_rate_limited", "1");
      if (cache && Array.isArray(cache.articles)) {
        renderArticles(filterArticles(cache.articles), "The news provider is limiting requests. Showing saved results instead. Try again in about one minute.");
      } else {
        showStatus("The news provider is limiting requests. Please wait at least one minute before trying again.");
      }
      return;
    }
    if (!response.ok) throw new Error(`News service returned HTTP ${response.status}.`);
    let data;
    try { data = JSON.parse(body); }
    catch { throw new Error("The news service returned an unexpected response, not news data."); }

    const articles = Array.isArray(data.articles) ? data.articles : [];
    if (!articles.length) {
      if (cache && Array.isArray(cache.articles)) {
        renderArticles(filterArticles(cache.articles), "No new reports returned. Showing previously saved results.");
      } else {
        showStatus("The news service returned no articles. Try again later.");
      }
      return;
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), articles }));
    sessionStorage.removeItem("apnm_rate_limited");
    renderArticles(filterArticles(articles), `Updated ${new Date().toLocaleTimeString()} · ${filterArticles(articles).length} matching reports.`);
  } catch (error) {
    if (cache && Array.isArray(cache.articles)) {
      renderArticles(filterArticles(cache.articles), "Could not contact the news service. Showing saved results instead.");
    } else {
      showStatus(`Could not load news: ${error.message || "Network or browser connection failed"}. Please try later.`);
    }
  }
}

$("refresh").addEventListener("click", loadNews);
$("district").addEventListener("change", () => {
  const cache = getCache();
  if (cache && Array.isArray(cache.articles)) renderArticles(filterArticles(cache.articles), "Showing saved results for the selected district.");
});
$("category").addEventListener("change", () => {
  const cache = getCache();
  if (cache && Array.isArray(cache.articles)) renderArticles(filterArticles(cache.articles), "Showing saved results for the selected category.");
});

// Do not automatically call the news provider on page load. This avoids repeated
// requests when the page is reopened or refreshed on an iPhone.
const initialCache = getCache();
if (initialCache && Array.isArray(initialCache.articles)) {
  renderArticles(filterArticles(initialCache.articles), "Previously saved reports are available. Tap Refresh news to check for updates.");
} else {
  showStatus("Tap Refresh news to request recent reports.");
}
