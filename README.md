# OpportunityX — Your AI-Powered Career Radar

A hackathon MVP that uses real TinyFish web browser agents to discover career opportunities, rank evidence against a student profile, and generate a practical application checklist. No database, login, sample listings, or frontend secrets.

## Quick start (Windows / VS Code)

Prerequisites: Python 3.11+ (3.12 or 3.13 recommended), Node.js 20.19+ or 22+, npm, internet access, and a TinyFish API key with available credits. Open the extracted `OpportunityX` folder in VS Code.

### Terminal 1 — FastAPI backend (PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
notepad .env
```

Paste your TinyFish API key immediately after `TINYFISH_API_KEY=` in the `.env` file, save and close Notepad. Do not commit this file. If you already have a `.env`, skip the copy step.

```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Using the virtual environment's Python directly avoids PowerShell activation policy issues. Check `http://127.0.0.1:8000/api/health`: `configured: true` means a nonempty key is loaded, not that TinyFish has authenticated it.

### Terminal 2 — React dashboard (from the project root)

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Keep both terminals running.

### macOS / Linux

```bash
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
# Edit .env and insert your key; never commit it.
.venv/bin/python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

In another terminal, from the project root, `cd frontend && npm install && npm run dev`.

## Live demo (no mock data)

1. Enter a profile, for example skills `Python, FastAPI`, interests `AI, Backend`, education `B.Tech`, graduation `2029`, location `India, Delhi`, category `Hackathon`, mode `Any`, research depth `Quick`.
2. Click **Launch career radar**. Quick mode uses one real agent per selected category; selecting Hackathon starts on Devpost. Deep mode includes an additional source where available. All categories can start five or more paid runs.
3. The activity panel shows the actual provider progress events. If TinyFish emits a `STREAMING_URL` event, click its browser-view link during the active run.
4. Results appear after each agent completes. Open **Match & plan** for score components, source evidence, and application checklist. Open Source and Apply / details to verify the listing.
5. Change filters or sorting without another API call. Try a second category only if credits and time permit.

If a source is blocked, has no relevant listings or the provider fails, the dashboard reports the actual error or empty result. It does not insert fake results. Scan duration and results depend on provider access and website availability.

## Architecture

```
React + Vite + Tailwind + Lucide
    | POST /api/discover (profile JSON)
    v
FastAPI (backend .env only)
    | POST https://agent.tinyfish.ai/v1/automation/run-sse
    | X-API-Key, URL, natural-language extraction goal
    v
TinyFish cloud browser -> public opportunity websites
    | SSE STARTED / PROGRESS / STREAMING_URL / COMPLETE
    v
Validate -> remove closed/expired -> deduplicate -> score -> plan
    | incremental NDJSON stream
    v
Dashboard (logs, cards, source links, filters, plans)
```

TinyFish's official cookbook documents the REST stream and final `resultJson` field: https://github.com/tinyfish-io/tinyfish-cookbook/tree/main/skills/use-tinyfish . The parser additionally supports `result_json` and `result` variants. Only successful COMPLETE events feed the listing pipeline. No model/LLM key is required other than TinyFish.

The static configuration contains source entry points, not opportunity records. Internship: Google Careers / Wellfound; Hackathon: Devpost / Devfolio; Scholarship: Buddy4Study / ScholarshipPortal; Grant: Startup India; Startup program: Y Combinator / Startup India. Sources can be changed in `backend/main.py` under `SOURCES` if a site is inaccessible. The MVP researches bounded selected websites, not every website on the internet.

## Transparent match score

| Dimension | Maximum weight |
|---|---:|
| Skills | 35 |
| Interests | 20 |
| Category | 15 |
| Location | 10 |
| Work mode | 10 |
| Education / graduation evidence | 10 |

The score is `round(100 × earned points / applicable maximum points)`. Unspecified profile dimensions are excluded; missing opportunity evidence earns zero for the relevant dimension. Skill and interest terms are matched as whole words/phrases, not semantic embeddings. Education/year matching is an explicit textual signal, not an admission or hiring eligibility verdict. Each card exposes its score breakdown. Scores are relevance indicators, not probabilities. Application plans are deterministic, category-aware checklists based on extracted eligibility/deadline, not invented provider requirements.

The backend removes records whose source reports closed/expired or whose explicitly extracted ISO deadline is earlier than the backend's current date. Same-day and ambiguous dates are retained for manual verification. It deduplicates by canonical application URL and normalized title/organization. Missing factual fields are displayed as Unknown. Records without an HTTP(S) application and evidence URL are omitted. Agent-provided links and evidence still require user verification; the backend validates URL syntax but does not independently certify each page. An application URL can be an official listing with application instructions if a direct form is unavailable.

## API

- `GET /api/health`: local service and nonempty key status.
- `POST /api/discover`: profile JSON, returns `application/x-ndjson` one JSON object per line. Events: `start`, `progress`, `browser`, `results`, `error`, `count`, `heartbeat`, `complete`.
- Interactive FastAPI documentation: `http://127.0.0.1:8000/docs`. For the full streaming experience use the dashboard or `curl -N`.

## Testing

```powershell
cd backend
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

The eight unit tests cover scoring, missing fields, duplicates, expiry, URL validation, payload parsing, SSE parsing and health/validation errors. Synthetic values appear only in tests, never in the runtime dashboard. For the frontend, `npm run build` creates `dist`; `npm run preview` serves the build locally while FastAPI is running.

Verification in the artifact environment: eight backend tests passed; Python compiled and React JSX had zero TypeScript parser syntax diagnostics. Network/DNS access to both the TinyFish API and npm registry was unavailable, so actual live provider authentication, browser results, npm dependency installation, Vite production build and visual browser verification were not completed here. Complete the live demo above on your internet-connected laptop.

## Limitations and security

- Local-only, no authentication. Do not expose port 8000 or 5173 publicly without authentication, rate limiting and a per-user quota; the API key could otherwise be abused indirectly.
- Profile fields are sent to TinyFish, so do not enter private documents, IDs or passwords. The backend does not persist profile data. TinyFish's own data policies apply.
- Website information can change. Agent extraction can be incomplete or inaccurate; source evidence is not independent verification. No applications are submitted automatically.
- Quick is the cost-controlled default. Up to three browser jobs run concurrently, with a 300-second per-job timeout. Stopping the local stream does not guarantee cancellation of the remote provider run; remote charges may still apply.
- The supplied chat key is intentionally omitted from all files. Rotate it after exposure and keep the replacement in `backend/.env` only.

## Project structure

```
OpportunityX/
  README.md
  .gitignore
  backend/
    .env.example
    main.py
    requirements.txt
    tests/test_core.py
  frontend/
    package.json
    vite.config.js
    tailwind.config.js
    postcss.config.js
    index.html
    src/main.jsx
    src/style.css
```
