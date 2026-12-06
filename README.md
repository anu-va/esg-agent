# ESG Supplier Data Quality & Gap Analysis Agent (POC)

A decision-support proof of concept. A buyer ("BuyerCo") asks SME suppliers for FY2024 sustainability data. The
agent checks what each supplier sends against a VSME-based request. It does **not** certify compliance.

Gemma 4 31B (via OpenRouter) reads documents and writes text. Python decides everything else.

## Run

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env          # then put your OpenRouter key in .env
.venv/bin/streamlit run esg_agent.py
```

CLI checks (no UI):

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
