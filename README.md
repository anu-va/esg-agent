# ESG Supplier Data Quality & Gap Analysis Agent (POC)

A decision-support proof of concept. A buyer ("BuyerCo") asks SME suppliers for sustainability data. The
agent checks what each supplier sends against a VSME-based request. It does **not** certify compliance.

The analyst gives every request detail in the chat (supplier, reporting period, headcount, vehicles, contact
email); the agent asks for whatever is missing and never suggests values. Periods can be relative ("current
financial year" resolves against today's date; a year that isn't over yet needs confirmation). Refreshing the
page starts a new request. To try it, upload files from `sample_docs/<supplier>/` (they cover FY2024).

**Demo tips** (on by default, switch in the header) put a short cue in each card: what to type, which sample
files to upload (with download buttons, so no copy of `sample_docs/` is needed) and which button comes next.
The main walkthrough uses Shannon; Liffey (edge cases) and Corrib (clean control) are offered as extras.
Start with them hidden with `DEMO_TIPS=0`.

Gemma 4 31B (via OpenRouter or Google AI Studio) reads documents and writes text. Python decides everything else.

## Run

You need Python 3.9 or newer and one API key: an [OpenRouter key](https://openrouter.ai/keys) or a
[Google AI Studio key](https://aistudio.google.com/apikey) (`GOOGLE_API_KEY`, the same key Colab's Secrets panel uses).
With both set, OpenRouter is used; `LLM_PROVIDER=google` forces Google.

- **Python:** the `python3` that ships with macOS (3.9) works. On Windows, install Python from
  [python.org](https://www.python.org/downloads/) and tick **"Add python.exe to PATH"** in the installer.
- **Start the app:**
  - **Windows:** double-click `start.bat`.
  - **macOS:** double-click `start.command`. If macOS says it can't verify the file, right-click it and
    choose **Open**.
  - **Any system, from a terminal:** `python3 start.py` (on Windows: `py start.py`).

The first run creates `.venv`, installs the packages (a few minutes) and asks for your key, which it saves
in `.env` on your computer. After that the same double-click opens the app straight away at
http://localhost:8501. Close the window to stop it.

If something breaks after an update, delete the `.venv` folder and start again.

<details><summary>Manual setup</summary>

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt     # Windows: .venv\Scripts\pip install -r requirements.txt
cp .env.example .env                           # Windows: copy .env.example .env   (then add your key)
.venv/bin/streamlit run esg_agent.py           # Windows: .venv\Scripts\streamlit run esg_agent.py
```

</details>

CLI checks (no UI; on Windows use `.venv\Scripts\python`):

```bash
.venv/bin/python esg_agent.py --selftest   # deterministic tools, no API calls
.venv/bin/python esg_agent.py --eval       # precision/recall vs gold labels (needs key or cache)
.venv/bin/python esg_agent.py --samples    # regenerate sample_docs/
```

Scanned PDF pages and photos (PNG/JPG) are read with RapidOCR. Its models ship inside the pip package,
so nothing else needs installing and OCR works offline. If the OCR packages are missing, scans are flagged
as unreadable instead.

Environment flags:

- `DEMO_OFFLINE=1` replays cached Gemma responses only and makes no network calls.
- `DEMO_FIXTURE=1` replays fixture extractions for the Shannon documents, for UI testing without a key.
- `ESG_TODAY=YYYY-MM-DD` fixes "today" for resolving relative periods (tests, reproducible runs).

## Google Colab

Upload or clone the folder (run the file itself, not pasted cells: it finds its folders from its own path).
Add `GOOGLE_API_KEY` in Colab's **Secrets** panel, then:

```python
!pip install -q -r requirements.txt
import os; from google.colab import userdata
os.environ["GOOGLE_API_KEY"] = userdata.get("GOOGLE_API_KEY")
!python esg_agent.py --selftest      # no API calls
!python esg_agent.py --eval          # Gemma on the 3 sample suppliers
```

The Streamlit app runs in Colab too (`!streamlit run esg_agent.py &`) but needs a tunnel (e.g. cloudflared) to open.
Through Google, Gemma's JSON output may not be schema-enforced; the agent then puts the schema in the prompt and
relies on its Pydantic validation and retry, so expect slightly more retries and results that differ from OpenRouter's.

## Next.js frontend (optional)

`web/` is a Next.js + shadcn/ui frontend built with [beUI](https://beui.dev) components. It talks to `server.py`,
a thin FastAPI layer over the same orchestrator, so every rule and decision still runs in `esg_agent.py`.

```bash
.venv/bin/uvicorn server:app --port 8000      # API (reads .env like the Streamlit app)
cd web && npm install && npm run dev          # http://localhost:3000
```

Set `NEXT_PUBLIC_API_URL` if the API isn't on `http://localhost:8000`.

## Architecture

```
                 ┌────────────────────────────────────────┐
                 │ ORCHESTRATOR (Python state machine)    │
                 │ stages · case state · routing · audit  │
                 └───────────────┬────────────────────────┘
   ┌──────────────┬──────────────┼──────────────┬──────────────────┐
   ▼              ▼              ▼              ▼                  ▼
Analyst Agent  Supplier Agent  Extractor    Follow-up Writer  Deterministic tools
(Gemma)        (Gemma)         (Gemma)      (Gemma)           (grounding, units, checks,
chat → action  chat → action   doc → items  finding → question  findings, routing)
```

The case moves through these stages: `DRAFT → SUPPLIER → REVIEW → (FOLLOWUP → REVIEW)* → ACCEPTED`. The supplier
fixes mechanical issues at upload. Only judgement calls reach the analyst.

See the docstring at the top of `esg_agent.py` for the safeguards list.
