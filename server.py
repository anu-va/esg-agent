"""
HTTP API for the Next.js frontend (web/).

A thin layer over the Orchestrator in 26339470.py: every endpoint calls one orchestrator method and returns
the whole case as a view model. All rules, routing and status logic stay in 26339470.py; this file only
translates HTTP to method calls. The Streamlit UI (`streamlit run 26339470.py`) keeps working unchanged.

Run:  .venv/bin/uvicorn server:app --port 8000
"""

from __future__ import annotations

import json
import os
import queue
import threading
from typing import Any, Optional

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel

import importlib

# The agent file is named 26339470.py (student ID), which is not a valid `import` name.
ea = importlib.import_module("26339470")
ACK_ONLY, CATALOGUE, Case, Stage = ea.ACK_ONLY, ea.CATALOGUE, ea.Case, ea.Stage

app = FastAPI(title="ESG Supplier Data Agent API")
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=os.getenv("WEB_ORIGIN_REGEX", r"http://(localhost|127\.0\.0\.1)(:\d+)?"),  # local dev only
    allow_methods=["*"],
    allow_headers=["*"],
)

# One case held in memory (single user, like the Streamlit session); the web app resets it on every page
# load, so a refresh starts a new request. The lock serialises changes.
ORCH = ea.Orchestrator(ea.GemmaClient())
if os.getenv("DEMO_FIXTURE") == "1":  # UI testing without an API key (Shannon documents only)
    ORCH.extractor = ea.FixtureExtractor(ea.SHANNON_FIXTURE)
LOCK = threading.Lock()
STATE: dict[str, Case] = {}


def new_case() -> Case:
    case = Case()
    ORCH.start(case)
    return case


STATE["case"] = new_case()


def case() -> Case:
    return STATE["case"]


def finding(fid: str) -> ea.Finding:
    f = next((x for x in case().findings if x.id == fid), None)
    if f is None:
        raise HTTPException(404, f"Unknown finding {fid}")
    return f


# ----------------------------------------------------------------------------- view model
def where(f: ea.Finding) -> str:
    return CATALOGUE[f.dp].label if f.dp else f.target


def finding_view(f: ea.Finding) -> dict[str, Any]:
    leave_label, leave_note = ea.LEAVE_LABELS.get(f.rule, ("Leave for BuyerCo", "Supplier left this for BuyerCo"))
    note = f.supplier_note if f.supplier_note and f.supplier_note not in ea.SYSTEM_NOTES else None
    return {
        "id": f.id, "rule": f.rule, "dp": f.dp, "where": where(f), "severity": f.severity, "title": f.title,
        "message": f.message, "quote": f.quote[:220], "source": f.source, "status": f.status,
        "decision": f.decision, "question": f.question, "supplierNote": f.supplier_note,
        "supplierOwnNote": note, "ackOnly": f.rule in ACK_ONLY,
        "leaveLabel": leave_label, "leaveNote": leave_note,
        "decidedByAnalyst": bool(f.history and f.history[-1].startswith("analyst")),
    }


def rows(c: Case, analyst: bool) -> list[dict[str, Any]]:
    out = []
    for dp_id in c.request.required_ids + c.request.optional_ids:
        dp = CATALOGUE[dp_id]
        v = c.values.get(dp_id)
        text, color, note = ea.dp_status(c, dp_id, analyst)
        shown = raw = src = ""
        if v:
            shown = ea.display_value(v)
            raw = f"{v.raw_value} {v.raw_unit}".strip()
            if dp.dimension == "period" or not raw or ea.normalise_text(raw) == ea.normalise_text(shown):
                raw = ""
            src = f"{v.source_doc} {v.page}".strip()
        out.append({"id": dp_id, "label": dp.label, "ref": dp.vsme_ref, "value": shown, "raw": raw[:60],
                    "source": src, "status": text, "color": color, "note": note if color != "green" else ""})
    return out


def view() -> dict[str, Any]:
    c = case()
    r = c.request
    nxt = ORCH.next_field(c)
    fixed = [f for f in c.findings if f.status in ("fixed_by_supplier", "resolved")]
    jp = ea.EXPORT_DIR / f"{ea.export_name(r)}.json"
    return {
        "stage": c.stage.value,
        "round": c.round,
        "mode": ORCH.llm.mode,
        "canReadDocs": ea.api_key_present() or ea.DEMO_OFFLINE or os.getenv("DEMO_FIXTURE") == "1",
        "request": {
            "supplier": r.supplier_name, "period": r.period, "headcount": r.headcount, "vehicles": r.vehicles,
            "contact": r.contact, "sentAt": r.sent_at, "capApplies": r.cap_applies, "nextField": nxt,
            "required": len(r.required_ids), "optional": len(r.optional_ids),
            "optionalLabels": [CATALOGUE[i].label for i in r.optional_ids],
            "beyondCapLabels": [CATALOGUE[i].label for i in r.beyond_cap_ids],
            "capSummary": ea.cap_summary(r) if r.headcount else None,
            "items": [{"id": i, "label": CATALOGUE[i].label, "ref": CATALOGUE[i].vsme_ref,
                       "requirement": ea.requirement_label(r, i)}
                      for i in r.required_ids + r.optional_ids],
        },
        "rows": {"analyst": rows(c, True), "supplier": rows(c, False)},
        "haveRequired": sum(1 for i in r.required_ids if i in c.values),
        "findings": [finding_view(f) for f in c.findings],
        "pending": len(ORCH.pending_decisions(c)),
        "asks": sum(1 for f in c.findings if f.decision == "ask" and f.status in ("routed", "answered")),
        "handled": len(fixed) + len(c.conversions),
        "docs": [{"name": d.name, "error": d.error} for d in c.docs],
        "safetyHits": c.safety_hits,
        "chats": {who: [m.model_dump() for m in msgs] for who, msgs in c.chats.items()},
        "suggestions": {"analyst": ea.chat_suggestions(c, "analyst"), "supplier": ea.chat_suggestions(c, "supplier")},
        "audit": [a.model_dump() for a in reversed(c.audit)],
        "exportReady": c.stage == Stage.ACCEPTED and jp.exists(),
    }


# ----------------------------------------------------------------------------- endpoints
class ChatIn(BaseModel):
    who: str
    text: str


class FindingIn(BaseModel):
    findingId: str
    text: str = ""
    decision: str = ""


@app.get("/api/state")
def get_state() -> dict[str, Any]:
    return view()


@app.post("/api/reset")
def reset() -> dict[str, Any]:
    with LOCK:
        STATE["case"] = new_case()
        return view()


@app.post("/api/chat")
def chat(body: ChatIn) -> StreamingResponse:
    """Server-sent events: `delta` events carry Gemma's partial answer, a final `done` event the new state."""
    if body.who not in ("analyst", "supplier") or not body.text.strip():
        raise HTTPException(400, "who must be analyst or supplier, text must not be empty")
    events: queue.Queue[Optional[dict[str, Any]]] = queue.Queue()

    def work() -> None:
        with LOCK:
            ORCH.llm.on_text = lambda part: events.put({"type": "delta", "text": part})
            try:
                if body.who == "analyst":
                    ORCH.analyst_message(case(), body.text.strip())
                else:
                    ORCH.supplier_message(case(), body.text.strip())
                events.put({"type": "done", "state": view()})
            except Exception as exc:  # report, never hang the stream
                events.put({"type": "error", "message": str(exc)})
            finally:
                ORCH.llm.on_text = None
                events.put(None)

    threading.Thread(target=work, daemon=True).start()

    def stream():
        while (ev := events.get()) is not None:
            yield f"data: {json.dumps(ev, default=str)}\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.post("/api/confirm")
def confirm() -> dict[str, Any]:
    with LOCK:
        ORCH.confirm_send(case())
        return view()


@app.post("/api/upload")
async def upload(files: list[UploadFile] = File(...)) -> dict[str, Any]:  # noqa: B008
    data = [(f.filename or "file", await f.read()) for f in files]
    with LOCK:
        ORCH.add_documents(case(), data)
        return view()


@app.post("/api/submit")
def submit() -> dict[str, Any]:
    with LOCK:
        if case().stage in (Stage.SUPPLIER, Stage.FOLLOWUP):
            ORCH.supplier_submit(case())
        return view()


@app.post("/api/leave")
def leave(body: FindingIn) -> dict[str, Any]:
    with LOCK:
        f = finding(body.findingId)
        ORCH.supplier_leave(case(), f.id, body.text or ea.LEAVE_LABELS.get(f.rule, ("", "Supplier left this for BuyerCo"))[1])
        return view()


@app.post("/api/answer")
def answer(body: FindingIn) -> dict[str, Any]:
    with LOCK:
        ORCH.supplier_answer(case(), finding(body.findingId).id, body.text)
        return view()


@app.post("/api/decide")
def decide(body: FindingIn) -> dict[str, Any]:
    if body.decision not in ("accept", "ask", "ack"):
        raise HTTPException(400, "decision must be accept, ask or ack")
    with LOCK:
        ORCH.decide(case(), finding(body.findingId).id, body.decision)
        return view()


@app.post("/api/undo")
def undo(body: FindingIn) -> dict[str, Any]:
    with LOCK:
        ORCH.undo_decision(case(), finding(body.findingId).id)
        return view()


@app.post("/api/question")
def edit_question(body: FindingIn) -> dict[str, Any]:
    """The analyst edits a drafted follow-up question before it is sent."""
    with LOCK:
        f = finding(body.findingId)
        if f.decision == "ask" and body.text.strip():
            f.question = body.text.strip()
        return view()


@app.post("/api/send-questions")
def send_questions() -> dict[str, Any]:
    with LOCK:
        if case().stage == Stage.REVIEW:
            ORCH.send_questions(case())
        return view()


@app.post("/api/accept")
def accept() -> dict[str, Any]:
    with LOCK:
        c = case()
        if c.stage == Stage.REVIEW and not ORCH.pending_decisions(c):
            ORCH.accept(c)
        return view()


@app.get("/api/export/{fmt}")
def export(fmt: str) -> FileResponse:
    if fmt not in ("json", "csv"):
        raise HTTPException(404)
    path = ea.EXPORT_DIR / f"{ea.export_name(case().request)}.{fmt}"
    if case().stage != Stage.ACCEPTED or not path.exists():
        raise HTTPException(404, "Accept the data first")
    return FileResponse(path, filename=path.name)

