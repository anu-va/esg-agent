"""Check every Streamlit call in esg_agent.py against the installed Streamlit's real signatures.

Catches "unexpected keyword argument" errors (an option added in a newer Streamlit) without having to click
through every screen. CI runs it on Python 3.9, which gets Streamlit 1.50, the oldest version we support.

Run:  python tests/check_streamlit_api.py
"""
import ast
import inspect
import sys
from pathlib import Path

import streamlit as st
from streamlit.delta_generator import DeltaGenerator

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "esg_agent.py"

# Element methods can be called on st or on a container/column/tab object (a DeltaGenerator).
DG_METHODS = {n for n in dir(DeltaGenerator) if not n.startswith("_")}
# Objects from other libraries whose methods share names with Streamlit's (draw.text, pdf.image, ...).
NOT_STREAMLIT = {"self", "ss", "os", "re", "draw", "pdf", "doc", "d", "img", "wb", "ws", "sheet", "path"}
# Put this comment on a call that tries a newer option and falls back on TypeError.
COMPAT_MARKER = "streamlit-compat"


def accepted(fn) -> tuple:
    params = inspect.signature(fn).parameters.values()
    if any(p.kind is p.VAR_KEYWORD for p in params):
        return None, True
    return {p.name for p in params}, False


def main() -> int:
    text = SOURCE.read_text(encoding="utf-8")
    lines = text.splitlines()
    tree = ast.parse(text)
    problems, checked = [], 0
    for node in ast.walk(tree):
        if not (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute)):
            continue
        name, owner = node.func.attr, node.func.value
        on_st = isinstance(owner, ast.Name) and owner.id == "st"
        if on_st:
            fn = getattr(st, name, None)
            if fn is None:
                problems.append(f"line {node.lineno}: st.{name} does not exist in Streamlit {st.__version__}")
                continue
        elif name in DG_METHODS and not (isinstance(owner, ast.Name) and owner.id in NOT_STREAMLIT):
            fn = getattr(DeltaGenerator, name)
        else:
            continue
        if not callable(fn):
            continue
        try:
            names, open_kwargs = accepted(fn)
        except (TypeError, ValueError):
            continue
        checked += 1
        call_lines = lines[node.lineno - 1:(node.end_lineno or node.lineno)]
        if open_kwargs or any(COMPAT_MARKER in line for line in call_lines):
            continue
        for kw in node.keywords:
            if kw.arg and kw.arg not in names:
                where = "st" if on_st else "<container>"
                problems.append(f"line {node.lineno}: {where}.{name}() has no '{kw.arg}' option "
                                f"in Streamlit {st.__version__}")
    print(f"Checked {checked} Streamlit calls against Streamlit {st.__version__}")
    for p in problems:
        print("  " + p)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
