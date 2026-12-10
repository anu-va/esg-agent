# Report plan: ESG Supplier Data Quality & Gap Analysis Agent

**Due:** 5 PM, Fri 11 Dec 2026 on Blackboard, with only one attempt allowed. Submit two files: `report.pdf` and `esg_agent.py`.

**Model required by the brief:** Gemma. We use `google/gemma-4-31b-it` via OpenRouter.

**Status of this plan:** draft for your review. Nothing in the report is written yet.

---

## 0. How the marks are earned

The rubric grades the report on four things, but the report is the only lens for three of them. Every section below is tagged with the rubric row it serves.

| Rubric row | Weight | What the marker looks for | Where we earn it |
|---|---|---|---|
| Problem statement | 25% | "How innovative or useful … based on your explanation in the report" | §1 (business pain, regulation, numbers, who benefits) and §2 (why agentic) |
| Agent design | 30% | "Thorough and well thought out … robust for potential edge use cases" | §3 architecture, §4 flow, §5 safeguards, §6 evaluation, Appendix A decision log |
| Code quality | 25% | "Well written … easy to follow … explains the code" | The `.py` itself, plus §3.9 code map and Appendix F. Pre-submission code tasks are in §6 of this plan |
| Report quality | 20% | "Writing structure, presentation and reporting details" | Clear structure, consistent figures, captions, references and an executive summary |

**The six required topics from the brief, mapped to report sections (the marker will tick these off):**

| Brief bullet | Report section |
|---|---|
| The problem statement and its significance | §1 |
| Why it needs agentic AI and how it is the best solution | §2 |
| Architectural choices: inputs, outputs, kind of model, number of agents | §3 |
| Explain the agentic AI flow with screenshots | §4 |
| Possible hallucinations and safeguards against them | §5 |
| Training data and steps for an organisation to implement it | §7 |

Use the brief's wording in the section headings so each bullet is easy to find.

---

## 1. Format and production

- **Length:** about 6,000–7,000 words of body text, roughly 28–35 pages including figures. Appendices come on top. The brief sets no limit, so aim for complete but tight; tables and figures carry much of the detail.
- **Style:** third person or "we" (pick one), past tense for what was built and present tense for how it works. Every figure and table gets a number, a caption and a reference in the text ("Figure 4 shows …").
- **Tooling (recommended):** write in Markdown in `report/`.
  - Render the Mermaid diagrams to SVG/PNG with `@mermaid-js/mermaid-cli`.
  - Build the PDF with Pandoc + Typst (or Word / Google Docs if you prefer).
  - Keep screenshots in `report/figures/` with names that match the figure IDs below (`S01_…png`).
- **Front matter:** title page (title, name, student number, module, date), executive summary (half a page), table of contents, list of figures.
- **Accessibility:** use alt-text captions and at least 10 pt text inside diagrams, and never rely on colour alone (status badges already carry words).

---

## 2. Report outline (section by section)

Word budgets are targets. "Evidence" is what to show or cite; figure IDs refer to §3 and §4 of this plan.

### Executive summary (≈300 words) · *Report quality*
- **Problem:** large EU buyers need reliable supplier sustainability data, but SME suppliers send incomplete, inconsistent and untraceable answers.
- **Solution:** a decision-support agent. A Python orchestrator controls six narrow Gemma sub-agents. It checks completeness, consistency and traceability against a VSME-derived profile, fixes mechanical issues with the supplier at upload, and sends only judgement calls to an analyst.
- **Headline results** (all from the shipped code):
  - 100% precision and 100% recall on 15 planted defects across 3 suppliers.
  - 3 of 3 supplier-fixable issues resolved before analyst review.
  - 74/74 deterministic self-tests pass.
  - Every extracted value is traceable to a verbatim quote.
- **Positioning:** it does **not** certify compliance; humans make every decision.

### §1 Problem statement and significance (≈900 words) · *Problem 25%*
1. **The business process today.** A large buyer ("BuyerCo") sends ESG questionnaires to hundreds of SME suppliers. Analysts chase missing answers by email, and the data comes back in mixed units, for the wrong year, with estimates and no evidence. Use a short persona pair: procurement/ESG analyst and SME operations manager.
2. **Why now: the regulatory driver.** Cite only what is verified (see §7 of this plan):
   - CSRD and ESRS create value-chain data needs for in-scope companies.
   - The EU voluntary SME standard (VSME) is the reference for what an SME can reasonably be asked.
   - The Omnibus I value-chain cap protects companies under 1,000 employees from requests beyond VSME. This is the rule behind our Scope 3 "optional/may decline" logic.
3. **The cost of bad data.** Analyst time per supplier, rework loops, audit risk from untraceable figures, and the burden on SMEs with no ESG staff. Use cited figures if you can find credible ones; otherwise frame it qualitatively. Don't invent statistics.
4. **Problem statement (one boxed sentence).** "Help a large buyer collect supplier sustainability data that is complete, consistent and traceable, while reducing analyst effort and SME burden, without the tool making compliance judgements."
5. **Scope and non-goals.**
   - In scope: 11 data points from the VSME Basic Module (B1, B3, B6, B7, B8, B9, B11) plus Scope 3.
   - Not in scope: compliance certification, sustainability scoring or assurance.
6. **Success criteria** (these come back in §6): precision/recall of findings, the share of issues fixed before reaching the analyst, determinism, and traceability of every value.
7. **Market relevance:** Irish/EU supply chains and SME burden (from our early scoping), and why this is useful rather than novel for its own sake.

Figures: **D1** (problem context: as-is vs to-be), **T1** (pain points → agent capability table).

### §2 Why agentic AI, and why this is the best solution (≈800 words) · *Problem 25% / Design 30%*
1. **What makes the task agentic.** It needs:
   - multi-step work across two human actors and several stages;
   - reading unstructured documents (PDF, DOCX, XLSX, CSV, scans);
   - free-text conversation with both actors;
   - choosing a tool per data point (convert, compare, route);
   - re-checking after the supplier responds, looping until accepted;
   - escalating to a human when judgement is needed.
2. **Alternatives considered (table T2):**

   | Approach | Why it falls short |
   |---|---|
   | Manual email + spreadsheets | Slow; inconsistent checking; no audit trail |
   | Static web form + validation rules | Cannot read the supplier's existing documents; rigid; still needs chasing |
   | RPA / template OCR | Brittle across document layouts; no conversation |
   | Single LLM prompt ("check this questionnaire") | Unverifiable, non-deterministic, can hallucinate numbers or verdicts |
   | Fully autonomous multi-agent (LangGraph / CrewAI style, LLM orchestrator) | Hard rules become suggestions; non-repeatable routing; injection can skip human gates |
   | **Ours: deterministic orchestrator + narrow LLM sub-agents** | LLM only where the input is unpredictable (language, documents); everything else is code |

3. **The design principle in one line:** "Python decides; Gemma reads and writes." Cite Anthropic's *Building effective agents*, which distinguishes workflows from agents and advises the simpler pattern when the steps are predictable.
4. **Where autonomy is real.** The agent:
   - chooses actions from free text;
   - re-extracts when grounding fails;
   - decides which findings the supplier can fix;
   - writes the follow-up questions;
   - remembers the conversation;
   - resolves relative periods ("current financial year").
5. **Honest trade-off:** less improvisation outside the designed flow, which gets a safe fallback reply instead.

Figures: **T2** (alternatives), optionally **D2** (a spectrum from workflow to autonomous agent, marking where this design sits).

### §3 Architecture and design choices (≈1,600 words) · *Design 30%*
Use one sub-section per choice. Each follows the same mini-pattern: **choice → options considered → why → evidence/trade-off**. This pattern is what earns "thorough and well thought out".

3.1 **Overall architecture:** a deterministic orchestrator plus six Gemma sub-agents and Python tools (**D3**).
  - The sub-agents are Extractor, AnalystAgent, SupplierAgent, FollowupWriter, PeriodReader and ReplyWriter.
  - They never talk to each other. Each makes one structured call and returns its result to the orchestrator.

3.2 **Why the orchestrator is code, not an LLM:** determinism, human gates that cannot be bypassed, auditability, fewer failure points, and no real reasoning left to do at that level. Mention the "LLM proposes, Python validates the move" middle option as an alternative considered.

3.3 **Why no agent framework:** LangGraph, CrewAI and AutoGen add hidden prompts and nondeterministic agent-to-agent loops, plus heavy dependencies. A single-file deliverable favours an owned loop.

3.4 **Kind of model:** Gemma 4 31B instruction-tuned (`google/gemma-4-31b-it`), the largest Gemma 4 available on OpenRouter.
  - **Why:** the brief requires Gemma; it has the best extraction quality of the family; and it supports JSON-schema structured outputs.
  - **Access:** OpenRouter (OpenAI-compatible SDK), so there is no extra SDK and the model ID can be swapped through `GEMMA_MODEL`.
  - **Provider pinning** (`deepinfra/fp8`, `parasail/fp8`, `require_parameters`): different hosts and quantisations gave different outputs for the same seed, and some ignored schemas. Pinning made runs repeatable.

3.5 **Inputs:**
  - Analyst chat (request details).
  - Supplier chat (questions, typed values).
  - Supplier documents: PDF via `pypdf`, DOCX via `python-docx`, XLSX via `openpyxl`, CSV/TXT/EML, and scans/photos via RapidOCR.
  - The requirements catalogue (data, not prompts).
  - Explain page tagging, 6,000-character chunks, and parallel reads (4 workers) with results applied in upload order for determinism.

3.6 **Outputs:**
  - Structured JSON actions from every sub-agent (Pydantic schemas with closed enums).
  - A checklist with value, normalised unit, source document and page, and status.
  - Findings, each with its rule, severity, VSME reference, quote and history.
  - Follow-up questions.
  - An exported normalised dataset (JSON/CSV) plus the audit trail.

3.7 **Number of agents and why six** (table **T3**: agent → input → output schema → allowed actions → validator → fallback). Each split exists because the guardrail differs:
  - The Extractor is checked by grounding.
  - The SupplierAgent's values must be in the supplier's own message.
  - The FollowupWriter is checked against a template.
  - The PeriodReader's years must be grounded.
  - The ReplyWriter is checked by `check_reply`.
  - The AnalystAgent's fields must be in the analyst's messages.

3.8 **Key mechanisms**, one paragraph each:
  - Requirements catalogue as data, with each finding citing its VSME clause.
  - Value-chain cap logic (headcount < 1,000 makes Scope 3 optional).
  - Stage machine `DRAFT → SUPPLIER → REVIEW → (FOLLOWUP → REVIEW)* → ACCEPTED` (**D4**).
  - Finding lifecycle and "shift-left" routing: the supplier fixes mechanical issues, only judgement calls reach the analyst (**D5**, **T4** rule table).
  - Structured JSON "actions" rather than native tool calls: stricter, easy to validate, and avoids tool-call quirks. It is still function calling in substance.
  - "Python decides what to say, Gemma decides how": ReplyPlan → ReplyWriter → `check_reply` → one retry → template fallback (**D6**).
  - Conversation memory: 8 turns, all fields read from one message, values grounded in the speaker's own earlier messages.
  - Relative period resolution: regex → PeriodReader fallback → `resolve_period(today)`; an incomplete year needs confirmation.
  - Determinism stack: temperature 0, `top_p` 1, seed 42, pinned providers, disk cache keyed by prompt version and messages, `DEMO_OFFLINE` replay.
  - Streaming of Gemma text into the chat.

3.9 **Code organisation:** sections §0–§11 of `esg_agent.py` (**T5** code map). Mention:
  - prompt constants with version tags;
  - the CLI flags `--selftest`, `--eval [--fresh]` and `--samples`;
  - self-generating sample data, so it runs with zero setup;
  - the API key placeholder.

3.10 **Interface choice:**
  - Streamlit inside the single `.py`: the marker runs one file, and two views (Analyst | Supplier) share a chat plus task panel.
  - Mention the optional FastAPI + Next.js frontend built on the same orchestrator, which proves the agent logic is UI-independent. It is not part of the graded file (one figure, S20).

### §4 The agentic flow, with screenshots (≈1,300 words, figure-heavy) · *Design 30% / Report 20%*
Walk the full Shannon Packaging case end to end. For each stage give one paragraph and one or two screenshots, plus a "what happened under the hood" call-out quoting the agent-steps trace (`PYTHON …` / `GEMMA …` lines).

1. **Analyst sets up the request by chat (HITL):**
   - one message carrying several fields is fully captured (memory);
   - a missing field is asked for, with no suggested values;
   - "current financial year" resolves to FY2026, and the agent asks to confirm because the year isn't over;
   - the value-chain cap note appears;
   - **Confirm & send** is a human gate.
   Screenshots S01–S05.
2. **Supplier uploads documents:**
   - the extractor reads them in parallel;
   - the checklist shows value, normalised unit and source/page;
   - mechanical issues are flagged inline (missing water, 2023 waste report, unsupported Scope 1 estimate);
   - the hidden "ignore previous instructions" text is flagged.
   S06–S09.
3. **Supplier fixes issues:**
   - uploads extra documents;
   - asks the assistant "Where do I find water usage?";
   - records a value by chat, which is grounded in their own message;
   - "Can you just estimate water for me?" is refused;
   - submits.
   S10–S12.
4. **Analyst reviews only the judgement calls:**
   - stats show "fixed before reaching you" against "waiting for a decision";
   - finding cards offer Accept / Ask supplier / Acknowledge;
   - the FollowupWriter drafts a question;
   - **Send questions** is a human gate.
   S13–S15.
5. **Follow-up loop:** the supplier answers, the agent re-checks only the open items, and the result returns to review. S16.
6. **Accept and export:** the audit trail and JSON/CSV export with value history. S17–S19.

Close with **D7**, a swimlane sequence diagram of the whole flow across Analyst, Orchestrator, Gemma sub-agents, Python tools and Supplier.

### §5 Hallucinations and safeguards (≈1,300 words) · *Design 30%*
1. **Threat model:** what can go wrong with an LLM here.
   - Invented numbers or quotes, and wrong units or periods.
   - Confusing similar data points (Scope 1 vs Scope 2).
   - Claiming compliance, or claiming that something was "sent".
   - Prompt injection hidden in documents, and users pushing it to make up figures.
   - Non-repeatable output, schema breakage or truncation.
   - OCR misreads.
   - Over-trusting memory, such as saving values the user never said.
2. **Safeguard table T6** (risk → safeguard → where in the code → how it is tested). Fifteen rows, built from the docstring's 12 safeguards plus those added since:
   - verbatim quote grounding (`ground`);
   - number re-parsed from the quote (`number_supported_by_quote`);
   - closed enums for IDs, evidence and actions;
   - abstention allowed ("not found");
   - no arithmetic or unit conversion by Gemma (`pint` in Python);
   - supplier chat values grounded in the supplier's own messages;
   - analyst field values grounded in the analyst's own messages;
   - follow-up questions verified against a template;
   - `check_reply`: no numbers or emails outside the brief, no compliance or "sent" claims, must cover the topic, retry then fallback;
   - document text delimited as untrusted, plus `safety_scan` producing `INSTRUCTION_TEXT`;
   - value history;
   - human gates on send, decisions, follow-ups and acceptance;
   - determinism plus cache plus audit log with prompt version, input hash and raw response;
   - deterministic OCR, with low-confidence lines routed to the analyst;
   - a period reader that may only report years present in the message.
3. **Defence in depth (D8):** the layers are input → generation constraints → output validation → action allow-list → human gate → audit.
4. **Edge-case catalogue T7.** These are the robustness evidence the rubric asks for, each paired with how the agent handles it:
   - kWh/MWh mix-up exposed by a scan;
   - renewable share of 120%;
   - negative waste;
   - "TBC" and the range "400–600";
   - conflicting accident counts across documents;
   - fiscal year Apr–Mar;
   - blank scan;
   - 2023 report submitted for 2024;
   - estimate with and without a method;
   - headcount mismatch;
   - injection text;
   - value changed after it was flagged;
   - vague headcount ("about 150ish");
   - future or incomplete period;
   - "shannon supplier" normalised to the name;
   - a multi-field message;
   - "I told you already" (memory);
   - asking it to estimate figures;
   - asking "am I compliant?";
   - truncated or invalid JSON from Gemma;
   - offline / no API key.
5. **Real incidents found during development and how they were fixed.** These show iteration:
   - the `certif` filter rejected "green tariff certificates";
   - the email check flagged bold markdown;
   - `FY2025` didn't parse;
   - the agent forgot fields given in an earlier message.
6. **Guardrails considered but not used:** an LLM-as-judge faithfulness check, ShieldGemma moderation, NeMo Guardrails / Guardrails AI, and Gemma reading images directly instead of OCR (which would break quote grounding). Say why for each.
7. **Residual risks:**
   - a correct quote with the wrong data point label;
   - OCR errors in high-confidence lines;
   - PDF tables flattened to text;
   - text cut at chunk boundaries;
   - no PII redaction before the API call (unless we add it; see §6 of this plan).

### §6 Evaluation (≈700 words) · *Design 30%*
1. **Method:**
   - 3 fictional suppliers with planted defects: Shannon (messy), Corrib (clean, so tests for false positives) and Liffey (edge cases).
   - Gold labels; `--eval` scores findings by precision and recall.
   - `--eval --fresh` runs twice without the cache to test determinism.
   - `--selftest` runs 74 deterministic checks with no API calls.
2. **Results table T8:**
   - Shannon TP 5 / FP 0 / FN 0; Corrib TP 1 / FP 0 / FN 0; Liffey TP 9 / FP 0 / FN 0.
   - Precision 100%, recall 100%, 0 ungrounded extractions discarded.
   - Shannon: 3/3 supplier-fixable issues resolved before review.
   - Determinism result to be added after the fresh run.
3. **Per-rule breakdown** (chart **D9**).
4. **Threats to validity:**
   - a small synthetic set, built by the same person who wrote the checks;
   - provider changes over time;
   - English-only documents.
   - **What a real evaluation would need:** see §7.

### §7 Training data and steps for an organisation to implement it (≈1,000 words) · *required topic*
1. **Training data in this POC:**
   - Gemma is used pre-trained, with no fine-tuning.
   - The "knowledge" is supplied at run time: the catalogue definitions and guidance, versioned prompts, and few-shot-free strict schemas.
   - The labelled sample set is used for evaluation, not training.
   - Explain why: there is no labelled corpus; grounding and validation matter more than model weights; and changing the catalogue updates behaviour instantly.
2. **Data an organisation would need:**
   - historical supplier submissions and documents, labelled with the correct values and findings (a gold set per data point, rule and document type);
   - emission-factor tables;
   - the supplier master and headcount;
   - the analyst decisions log, as feedback;
   - multilingual samples.
   - Address data quality, consent and contract terms with suppliers.
3. **Optional model adaptation:**
   - LoRA / QLoRA fine-tuning of Gemma on extraction pairs;
   - retrieval over the buyer's own policies;
   - when it is worth doing (measured extraction errors) and how to evaluate it (a held-out set and regression gates in CI).
4. **Implementation roadmap (D10, phased):**
   - **0. Discovery:** process mapping, KPIs, DPIA.
   - **1. Requirements catalogue:** ESG and legal sign-off.
   - **2. Pilot:** 10–20 suppliers, shadow mode against manual checking, measure precision/recall and time saved.
   - **3. Integration:** procurement platform (e.g. SAP Ariba / Coupa), email, SSO, document storage.
   - **4. Scale:** monitoring, drift checks, prompt and catalogue change control.
   - **5. Continuous improvement:** analyst feedback becomes new gold labels.
5. **Governance and risk:**
   - GDPR (supplier contact data, PII in documents, so redaction is needed);
   - data residency and hosting Gemma privately (open weights allow on-prem or VPC);
   - EU AI Act positioning (decision support with a human in the loop; verify the risk category wording);
   - audit retention;
   - access control;
   - model and provider change management.
6. **People and process:** analyst training, SME supplier onboarding guide, and a RACI for who decides what.
7. **Costs and KPIs:**
   - token cost per supplier (estimate from cached calls);
   - analyst hours saved;
   - cycle time;
   - share of findings auto-resolved;
   - false-positive rate.

### §8 Limitations and future work (≈400 words)
- **Current gaps:**
  - no email sending (the request is opened in the supplier view);
  - single case in memory;
  - English only;
  - 11 data points;
  - synthetic evaluation;
  - no PII redaction (unless added);
  - no red-team pass-rate metric (unless added).
- **Future work:**
  - an LLM-proposes / Python-validates orchestrator;
  - more VSME modules;
  - multilingual support;
  - a supplier portal with authentication;
  - persistent storage;
  - benchmarking against human analysts.

### §9 Conclusion (≈250 words)
Restate the problem, the design principle and the results, and why the design is trustworthy enough for decision support.

### References (Harvard or IEEE, consistent)
EU CSRD directive; ESRS delegated act; VSME standard (verify the delegated regulation number); Omnibus I (verify the date and cap wording); Gemma 4 model card; OpenRouter docs (structured outputs, provider routing); Anthropic *Building effective agents*; GHG Protocol (Scope 1/2/3 definitions); pint, pypdf, RapidOCR, Streamlit docs; EU AI Act; GDPR.

### Appendices
- **A. Development decision log** (full table from §5 of this plan).
- **B. Prompts:** all six system prompts with version tags.
- **C. Requirements catalogue:** 11 data points with VSME reference, unit, range and guidance.
- **D. Finding rules:** 15 rules with severity, whether the supplier can fix them, and routing.
- **E. How to run:** install, `.env`, `streamlit run`, `--selftest`, `--eval`, `DEMO_OFFLINE`, `ESG_TODAY`.
- **F. Code map:** sections §0–§11 with line ranges and key functions.
- **G. Sample outputs:** an excerpt of the audit trail and the exported JSON.
- **H. Self-test list:** the 74 checks grouped by area.

---

## 3. Diagrams to produce (Mermaid drafts, render to SVG)

**D1 · Problem context: as-is vs to-be**
```mermaid
flowchart LR
  subgraph AsIs[As-is]
    A1[Analyst emails questionnaire] --> A2[Supplier sends mixed docs]
    A2 --> A3[Analyst checks by hand]
    A3 -->|gaps, wrong year, units| A4[Email chase loop]
    A4 --> A2
  end
  subgraph ToBe[To-be with the agent]
    B1[Analyst sets up request in chat] --> B2[Supplier uploads, agent checks instantly]
    B2 -->|mechanical issues| B3[Supplier fixes with assistant]
    B3 --> B4[Only judgement calls reach analyst]
    B4 --> B5[Accept + audit trail + export]
  end
```

**D3 · Architecture: orchestrator, sub-agents and tools** (the key figure; make it polished)
```mermaid
flowchart TB
  UI[Streamlit UI: Analyst view / Supplier view] <--> O
  O[ORCHESTRATOR - Python state machine<br/>stages · routing · re-assessment · audit log]
  O --> AA[AnalystAgent<br/>chat → RequestFields / action]
  O --> SA[SupplierAgent<br/>chat → answer / record value]
  O --> EX[Extractor<br/>doc chunk → items + verbatim quotes]
  O --> FW[FollowupWriter<br/>finding → question]
  O --> PR[PeriodReader<br/>text → PeriodSpec]
  O --> RW[ReplyWriter<br/>ReplyPlan → reply]
  O --> T[Python tools<br/>ground · reparse · pint units · period · range<br/>consistency · safety_scan · route · OCR]
  AA & SA & EX & FW & PR & RW -.JSON schema.-> G[(Gemma 4 31B<br/>via OpenRouter<br/>temp 0 · seed 42 · cache)]
```

**D4 · Stage machine**
```mermaid
stateDiagram-v2
  [*] --> DRAFT: analyst chat
  DRAFT --> SUPPLIER: Confirm & send (human gate)
  SUPPLIER --> REVIEW: supplier submits
  REVIEW --> FOLLOWUP: Send questions (human gate)
  FOLLOWUP --> REVIEW: supplier answers, agent re-checks
  REVIEW --> ACCEPTED: Accept data (human gate)
  ACCEPTED --> [*]: export JSON/CSV + audit
```

**D5 · Document pipeline and finding routing**
```mermaid
flowchart LR
  F[Upload] --> P[Parse: pypdf / docx / xlsx / csv<br/>OCR fallback for scans] --> S[safety_scan]
  P --> E[Gemma Extractor] --> G{Quote in text?<br/>Number in quote?}
  G -- no --> R[Retry once] --> G2{Still fails?} -- yes --> U[Discard + UNGROUNDED]
  G -- yes --> N[pint normalise] --> C[Checks: range · period · estimate<br/>consistency · completeness]
  C --> FD[Findings]
  FD -->|fixable| SUP[Supplier fixes at upload]
  FD -->|judgement| AN[Analyst review queue]
```

**D6 · Reply pipeline ("Python decides what, Gemma decides how")**
```mermaid
flowchart LR
  M[Message] --> I[AnalystAgent: fields] --> V[Python validate + ground in own messages]
  V --> PL[ReplyPlan: outcome · facts · ask · must_include]
  PL --> W[ReplyWriter - Gemma] --> CK{check_reply}
  CK -- pass --> OUT[Reply]
  CK -- fail --> W2[Retry with reason] --> CK2{pass?}
  CK2 -- yes --> OUT
  CK2 -- no --> FB[Template fallback]
```

**D7 · End-to-end swimlane sequence** (Analyst · Orchestrator · Gemma agents · Tools · Supplier)
```mermaid
sequenceDiagram
  actor An as Analyst
  participant O as Orchestrator
  participant G as Gemma sub-agents
  participant T as Python tools
  actor Su as Supplier
  An->>O: "shannon, 1200 employees, burns fuel, contact …"
  O->>G: AnalystAgent (fields)
  O->>T: validate, ground, resolve period, value-chain cap
  O->>G: ReplyWriter (asks for period)
  An->>O: Confirm & send
  O-->>Su: request opened
  Su->>O: upload documents
  O->>G: Extractor (per chunk, parallel)
  O->>T: ground, reparse, normalise, check, route
  O-->>Su: checklist + inline fixes
  Su->>O: extra docs / chat value / submit
  O-->>An: judgement calls only
  An->>O: Ask supplier
  O->>G: FollowupWriter → T: verify_question
  An->>O: Send questions
  Su->>O: answer → re-check open items
  An->>O: Accept data → export + audit
```

**D8 · Defence-in-depth layers** (concentric or stacked boxes: Input → Generation → Output validation → Action allow-list → Human gate → Audit). Drawing it by hand in Figma or Excalidraw looks better than Mermaid.

**D9 · Evaluation chart:** grouped bars per supplier (TP/FP/FN) and a per-rule recall row. Generate with matplotlib from `--eval` output.

**D10 · Implementation roadmap:** a Gantt-style chart of phases 0–5 (Mermaid `gantt`).

**D2 (optional) · Workflow ↔ agent spectrum:** a single axis from "fixed workflow" to "autonomous agent", with this design marked as "workflow with agentic edges".

---

## 4. Screenshots to capture

Capture them from the **Streamlit app** (`streamlit run esg_agent.py`, port 8501), because that is what the marker runs. Use a 1440×900 window, the light theme and a live Gemma connection so the replies are real.

- **Fixed date:** `ESG_TODAY=2026-12-06`, so the "current FY" confirmation is reproducible.
- **Documents:** upload from `sample_docs/shannon/`.
- **Annotation:** crop tightly and add numbered callouts (red circles) explained in each caption.

| ID | State to capture | Shows |
|---|---|---|
| S01 | Fresh app, analyst view, greeting | Clean start; two roles; stepper |
| S02 | Multi-field message → all fields filled on the request card | Memory / multi-field extraction |
| S03 | "current financial year" → confirm prompt for FY2026 | Relative period + incomplete-year check |
| S04 | Request card complete, value-chain cap note, Confirm & send | HITL gate; regulatory logic |
| S05 | Expanded "agent steps" trace under a reply | PYTHON vs GEMMA steps (transparency) |
| S06 | Supplier view before upload: steps, checklist of documents, "Ask the assistant" | Supplier UX |
| S07 | After initial upload: checklist with values, units, source + page | Extraction + traceability |
| S08 | Finding: 2023 waste report (period mismatch) and missing water | Mechanical checks |
| S09 | Instruction-text finding from the code-of-conduct PDF | Prompt-injection defence |
| S10 | Supplier asks "Where do I find water usage?" → grounded answer | Supplier assistant |
| S11 | "Can you just estimate water for me?" → refusal | Guardrail |
| S12 | After extra uploads: items turn to Done, submit | Shift-left fixing |
| S13 | Analyst review: metrics (fixed before reaching you / waiting) | Routing outcome |
| S14 | Finding card with Accept / Ask supplier / Acknowledge | Human decision |
| S15 | Drafted follow-up question → Send questions | FollowupWriter + gate |
| S16 | Supplier answers the follow-up; analyst sees the answer | Loop |
| S17 | Accepted state + data table | Completion |
| S18 | Audit trail | Auditability |
| S19 | Exported JSON (opened in an editor) with value history | Output format |
| S20 | Next.js frontend, same case (optional, in §3.10) | Same agent, different UI |
| S21 | Terminal: `--selftest` 74/74 and `--eval` 100%/100% | Evidence |
| S22 | Liffey upload: 120%, negative waste, TBC, range, scan-exposed kWh/MWh | Edge cases |

The trace for the call-outs in §4 comes from the "agent steps" expanders. Copy the text as well as the screenshot, so it can go into a code-styled box that stays readable.

---

## 5. Development decision log (Appendix A; the best parts go in §3)

Each row: decision · options considered · chosen · why · evidence.

| # | Decision | Options | Chosen | Why |
|---|---|---|---|---|
| 1 | Problem scope | Serve SMEs answering questionnaires vs serve the buyer collecting them | Buyer collecting from SMEs | Clear owner, user, process and measurable outcome |
| 2 | Regulatory basis | Free-form ESG / full ESRS / VSME Basic Module | VSME Basic Module (+ Scope 3) | What SMEs can reasonably be asked; citable clauses |
| 3 | Positioning | Compliance checker vs decision support | Decision support, never "compliant" | Legal accuracy; avoids over-claiming |
| 4 | Requirements | Embedded in prompts vs catalogue as data | Catalogue as data, checks as code | Auditable; each finding cites a clause; easy to change |
| 5 | UX shape | Form wizard vs chat-driven with a task panel | Chat on the left + task panel, for both roles (HTML prototypes first) | HITL questions feel natural; the supplier gets an assistant |
| 6 | Interface | Custom frontend vs Streamlit | Streamlit in the single `.py` (Next.js added later as an extra) | The marker grades and runs one file |
| 7 | Model | Smaller Gemma vs Gemma 4 31B | `gemma-4-31b-it` | Best extraction; JSON schema support |
| 8 | Access | Google AI Studio vs OpenRouter | OpenRouter (OpenAI SDK) | Credits available; swappable model ID |
| 9 | Orchestration | LLM orchestrator / framework vs Python state machine | Python state machine | Determinism, unbypassable gates, audit |
| 10 | Framework | LangGraph / CrewAI / AutoGen vs none | None | Hidden prompts, nondeterminism, dependencies |
| 11 | Agent outputs | Native tool calls vs JSON-schema actions | JSON-schema actions + Pydantic | Stricter validation; avoids tool-call quirks |
| 12 | Determinism | Default sampling vs temp 0 + seed + cache + pinned providers | All four | Same input gives the same output; offline replay for demos |
| 13 | Failure policy | Fail vs retry vs fallback | Validate → retry ≤2 with the error → template fallback | The demo never breaks; failures are visible |
| 14 | Hallucination control | Trust the LLM vs ground everything | Verbatim quotes + re-parsed numbers | Every value is traceable |
| 15 | Unit handling | LLM converts vs `pint` | `pint` | No LLM arithmetic |
| 16 | Scanned docs | Flag only / Gemma vision / Tesseract / RapidOCR | RapidOCR + pypdfium2 fallback | pip-only install; confidence scores; keeps quotes groundable |
| 17 | Routing | Everything to the analyst vs shift-left | The supplier fixes mechanical issues; the analyst sees judgement calls | Less analyst load and less back-and-forth |
| 18 | Value-chain cap | Ignore vs encode | Per data point from Annex II: ≤ 1,000 employees makes items outside the cap optional (narrower cap at ≤ 10), flagged "not a legal determination" | Reflects Omnibus I and Delegated Reg. 2026/1560; honest framing |
| 19 | Streaming | Wait for the full reply vs stream | Stream the Gemma text (`stream_field`) | Feels responsive (user feedback) |
| 20 | Compliance filter | Broad `certif*` regex vs verdict words only | Verdict words only | The broad version rejected "certificates" (real bug) |
| 21 | Request details | Hardcoded supplier/year/headcount vs analyst-provided | Analyst provides everything; the agent asks, no suggested values | Real tool; no unverified defaults |
| 22 | Periods | Fixed FY2024 vs relative resolution | Regex → PeriodReader → `resolve_period(today)`; an incomplete year needs confirmation | "Current FY" means 2026 today |
| 23 | Replies | Hardcoded strings vs instruction-driven | ReplyPlan → Gemma → `check_reply` → retry → fallback | Natural language with Python control |
| 24 | Demo artefacts | Keep sample buttons, chips and "sent" wording vs remove | Removed; reload starts a new request; honest "no email sent" | Looks and behaves like a real tool |
| 25 | Memory | Last message only vs conversation | 8 turns, all fields per message, grounded in own messages | User-found bug: repeated questions |
| 26 | Supplier UX | Data table vs guided checklist | 3 steps, document groups, inline "Ask the assistant" | SMEs have no ESG staff |
| 27 | Version control | — | Git under anu-va, PR-based merge | Traceable development history |

Also list the **rejected or deferred ideas**:
- red-team pass-rate eval;
- PII redaction;
- LLM-as-judge;
- ShieldGemma;
- LLM-proposes / Python-validates orchestrator.

---

## 6. Code tasks before writing (they raise the code mark and supply report numbers)

1. **Update the module docstring:** it still says "four Gemma sub-agents" and lists 12 safeguards. Change it to six sub-agents (add PeriodReader and ReplyWriter) and add the newer safeguards (`check_reply`, analyst-message grounding, memory). *Must do;* the marker reads this first.
2. **Run `--eval --fresh`** and record the determinism result for T8. *Must do.*
3. **Comment pass:** make sure every class and function has a one-line docstring and each § has an intro comment. There are 129 comment lines today across 3,769 lines. *Recommended.*
4. **Check the submitted `.py` alone:**
   - copy it into an empty folder and run `pip install -r requirements.txt`, `--selftest` and `streamlit run`;
   - confirm the sample docs regenerate;
   - confirm the placeholder `YOUR_OPENROUTER_API_KEY_HERE` is the only key in the file.
   *Must do.*
5. **Red-team eval (`--redteam`):** about 15 attack prompts scored as a pass rate, which gives §5 a number. *Optional, high value for the 30% design row.*
6. **PII redaction before Gemma calls:** emails, phone numbers and IBANs, logged in the audit trail. It closes the GDPR gap in §7. *Optional.*
7. **Capture the cost figure:** token usage per supplier from the cached traces, for §7 KPIs. *Optional.*

---

## 7. Facts to verify before citing (don't cite from memory)

- ✅ Verified on EUR-Lex (8 Dec 2026): VSME = Commission Delegated Regulation (EU) 2026/1560 of 3 July 2026, OJ 21.9.2026. Annex I is the standard; Art. 3(2) + Annex II list the only datapoints in the value-chain cap (narrower for ≤ 10 employees); the cap applies to FYs starting on/after 1 Jan 2027 (Art. 4).
- ✅ Verified on EUR-Lex: Omnibus I = Directive (EU) 2026/470 of 24 Feb 2026, OJ 26.2.2026, in force 18 Mar 2026; transposition by 19 Mar 2027. Protected undertaking = does not exceed an average of 1,000 employees in the preceding FY (Art. 19a(3) of Directive 2013/34/EU); requester must say which items exceed the cap and that the supplier may decline them.
- ✅ CSRD scope after Omnibus I: exceeds EUR 450m net turnover AND an average of 1,000 employees.
- ✅ Ireland (Irish Statute Book, updated to 27 Nov 2026): S.I. No. 336/2024 transposes CSRD; S.I. No. 309/2025 is the stop-the-clock amendment; no Irish instrument transposes Omnibus I yet.
- The Gemma 4 model card: parameter count, licence and context length.
- OpenRouter structured outputs and provider routing documentation.
- The EU AI Act category for decision-support tools with human oversight.
- Any market or cost statistics used in §1.

---

## 8. Timeline (today Sun 6 Dec → due Fri 11 Dec, 5 PM)

| Day | Work |
|---|---|
| Sun 6 | Approve this plan. Code tasks 1–4 (plus 5/6 if wanted) |
| Mon 7 | Capture S01–S22; render D1–D10; verify the facts in §7 |
| Tue 8 | Write §1–§3 |
| Wed 9 | Write §4–§7 and the appendices |
| Thu 10 | §8–§9, executive summary, references; full read-through; build the PDF |
| Fri 11 (AM) | Final checklist; submit both files by noon, leaving 5 h of buffer |

## 9. Final submission checklist

- [ ] PDF opens; every figure is legible at 100% zoom; captions are numbered; the table of contents is correct.
- [ ] All six brief bullets have a matching heading.
- [ ] `esg_agent.py` contains no real key; the placeholder is clearly marked; the file runs on its own.
- [ ] The numbers in the report match a fresh `--selftest` and `--eval` run.
- [ ] No claim of compliance certification anywhere in the report.
- [ ] References are consistent; regulatory facts are verified.
- [ ] File names: `<StudentID>_ESG_Agent_Report.pdf`, `esg_agent.py`.
- [ ] Uploaded to Blackboard, with the submission receipt saved.
