# Current With Kishan Sir

Gujarati exam-preparation app: daily current affairs (World / India / Gujarat), current affairs PDFs, new recruitment, subject-wise MCQs, mock tests and old papers.

- `index.html`, `app.js`, `data.js` — the app
- `ca/YYYY-MM-DD.json` — daily current affairs
- `pdf/` — daily and monthly PDFs, listed in `pdf/index.json`
- `jobs.json` — recruitment list
- `updates.json` — results, call letters / exam dates and answer keys
- `replies.json` — answers to the mistakes that students reported (report id → what was found); no student text
- `tools/make_pdf.py` — builds the daily PDFs
- `tools/make_month.py` — builds the monthly PDF on the last day of the month, from every day's edition

Hosted on Cloudflare Pages, which rebuilds the site on every push to `main`. No file may be larger than 25 MiB.

Content files are updated automatically every morning.

## Tests that all students take together (રેન્ક)
`maha/config.json` lists the events (start, minutes, parts, pass %). The questions of an event are in `maha/<id>.json`, locked by `tools/make_event.py`; never put the open questions into this public repository. The server that opens the lock at the start and counts the marks is in the branch `server` (Cloudflare Worker `maha-test`).
