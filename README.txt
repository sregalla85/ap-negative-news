AP NEGATIVE NEWS MONITOR — PUBLISHER FEED UPDATE

WHAT THIS CHANGES
- Replaces direct iPhone-to-GDELT requests with a scheduled collector.
- Prioritises Telugu publisher headlines: ABP Desam, Andhra Jyothy, Eenadu, Sakshi, TV9 Telugu, NTV Telugu and Andhra Prabha.
- Adds English-language Andhra Pradesh coverage from The Hindu and The Hans India.
- Stores headlines, summaries, timestamps, source labels and original links in news.json.
- Filters for likely negative-news keywords. This is still a keyword prototype, not AI or complete coverage.

INSTALL ON YOUR EXISTING GITHUB REPOSITORY (iPhone)
1. Download and unzip this pack in the iPhone Files app.
2. Open your GitHub repository in Safari.
3. Upload/replace app.js in the repository root with this pack's app.js.
4. Upload collector.py into the repository root.
5. Create folders .github then workflows if they do not exist. Upload collect-news.yml inside .github/workflows/.
   GitHub mobile may not make nested folders easy. If needed, use Add file > Create new file and name it exactly:
   .github/workflows/collect-news.yml
   Paste the contents from this pack's file and commit.
6. Commit all changes to the main branch.
7. In the repository, open Actions > Collect Andhra Pradesh news > Run workflow.
8. Wait for the run to finish. Check that news.json appears in the repository root.
9. Open your GitHub Pages site and refresh. It reads news.json; the scheduled job updates it about every 15 minutes (GitHub may delay scheduled runs).

IMPORTANT
- Keep your existing index.html, styles.css, sw.js, manifest.webmanifest and icons.
- This package does not require deleting the other files.
- Telugu mode filters Telugu publisher feeds; it does not translate English articles.
- Some publishers may block automated feed access or change their feed formats. The collector logs source errors in the GitHub Actions run. Not every publisher necessarily provides an open RSS feed.
- Headlines and short descriptions are displayed with links to original publishers. Do not republish full articles. Follow publisher terms and copyright rules before public release.
- GitHub Pages alone cannot run scheduled Python. GitHub Actions performs collection; the Pages site only displays the generated JSON.
- For personal use this is an initial practical version. Public release needs testing, source permissions/terms review, stronger Telugu relevance checks, duplicate handling and monitoring.
