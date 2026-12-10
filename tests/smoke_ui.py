"""Cross-platform smoke test: the Streamlit UI loads and switches views, and exports round-trip non-ASCII text.

Run:  python tests/smoke_ui.py      (no API key needed; uses DEMO_FIXTURE)
Exits non-zero on any failure. CI runs this on Windows, macOS and Linux.
"""
import json
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.environ["DEMO_FIXTURE"] = "1"
os.environ.pop("OPENROUTER_API_KEY", None)
sys.path.insert(0, str(ROOT))

failures = []


def check(name: str, ok: bool, detail: str = "") -> None:
    print(f"  {'PASS' if ok else 'FAIL'}  {name}{('  ' + detail) if detail and not ok else ''}", flush=True)
    if not ok:
        failures.append(name)


def ui() -> None:
    from streamlit.testing.v1 import AppTest
    try:
        from streamlit.testing.v1.errors import AppTestError
    except ImportError:           # Streamlit 1.50 has no AppTestError
        AppTestError = ValueError
    at = AppTest.from_file(str(ROOT / "26339470.py"), default_timeout=180).run()
    check("app loads without errors", not at.exception, str([e.value for e in at.exception][:2]))
    toggles = at.get("button_group")
    check("Analyst/Supplier toggle is shown", len(toggles) >= 1)
    if not toggles:
        return
    for role in ("Supplier", "Analyst"):
        toggle = at.get("button_group")[0]
        try:                      # newer AppTest takes the option, older takes a list of options
            toggle.set_value(role).run()
        except (ValueError, AppTestError):
            at.get("button_group")[0].set_value([role]).run()
        check(f"switch to {role}", not at.exception and at.session_state["role"] == role,
              str([e.value for e in at.exception][:2]))


# Opens the app on a case that already has Shannon's documents (no API key needed), so the screens
# after the request is sent (tabs, data table, findings, audit) are rendered too.
CASE_SCRIPT = """
import sys
sys.path.insert(0, {root!r})
import importlib
import streamlit as st
ea = importlib.import_module("26339470")
ss = st.session_state
if "case" not in ss:
    orch = ea.get_orchestrator()
    orch.extractor = ea.FixtureExtractor(ea.SHANNON_FIXTURE)
    case = ea.new_case_for("shannon")
    orch.add_documents(case, ea.sample_files("shannon"), quiet=True)
    if {submit!r}:
        orch.supplier_submit(case)
    ss.case, ss.upl_key = case, 0
ea.run_app()
"""


def later_screens() -> None:
    from streamlit.testing.v1 import AppTest
    for submit, stage in ((False, "supplier uploading"), (True, "analyst reviewing")):
        for role in ("Analyst", "Supplier"):
            at = AppTest.from_string(CASE_SCRIPT.format(root=str(ROOT), submit=submit), default_timeout=180)
            at.session_state["role"] = role
            at.run()
            check(f"{stage}: {role} view renders", not at.exception and len(at.tabs) >= 2,
                  f"tabs={len(at.tabs)} errors={[e.value for e in at.exception][:2]}")


def export() -> None:
    import importlib
    ea = importlib.import_module("26339470")
    with tempfile.TemporaryDirectory() as tmp:
        ea.EXPORT_DIR = Path(tmp)
        orch = ea.Orchestrator(ea.GemmaClient(offline=True))
        orch.extractor = ea.FixtureExtractor(ea.SHANNON_FIXTURE)
        case = ea.new_case_for("shannon")
        orch.add_documents(case, ea.sample_files("shannon"), quiet=True)
        marker = "CO₂e · 3,200 m³ – “quoted”"
        value = next(iter(case.values.values()))
        value.evidence = marker
        ea.export_case(case)
        csv_text = next(Path(tmp).glob("*.csv")).read_text(encoding="utf-8-sig")
        data = json.loads(next(Path(tmp).glob("*.json")).read_text(encoding="utf-8"))
        check("CSV export keeps non-ASCII text", marker in csv_text)
        check("JSON export keeps non-ASCII text", any(r["evidence"] == marker for r in data["data"]))


if __name__ == "__main__":
    print(f"Python {sys.version.split()[0]} on {sys.platform}", flush=True)
    ui()
    later_screens()
    export()
    print(f"\n{'FAILED: ' + ', '.join(failures) if failures else 'All smoke checks passed'}")
    sys.exit(1 if failures else 0)
