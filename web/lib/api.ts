// Typed client for the Python API in ../server.py. Every call returns the whole case view model.

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type Stage = "DRAFT" | "SUPPLIER" | "REVIEW" | "FOLLOWUP" | "ACCEPTED";
export type Who = "analyst" | "supplier";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  steps: string[];
}

export interface Finding {
  id: string;
  rule: string;
  dp: string | null;
  where: string;
  severity: "high" | "medium" | "low" | "info";
  title: string;
  message: string;
  quote: string;
  source: string;
  status: string;
  decision: "accept" | "ask" | "ack" | null;
  question: string | null;
  supplierNote: string | null;
  supplierOwnNote: string | null;
  ackOnly: boolean;
  leaveLabel: string;
  leaveNote: string;
  decidedByAnalyst: boolean;
}

export interface Row {
  id: string;
  label: string;
  ref: string;
  value: string;
  raw: string;
  source: string;
  status: string;
  color: "green" | "red" | "amber" | "blue" | "zinc";
  note: string;
}

export interface CaseView {
  stage: Stage;
  round: number;
  mode: string;
  canReadDocs: boolean;
  request: {
    supplier: string | null;
    period: string | null;
    headcount: number | null;
    vehicles: string | null;
    contact: string | null;
    sentAt: string | null;
    capApplies: boolean | null;
    nextField: string | null;
    required: number;
    optional: number;
    optionalLabels: string[];
    beyondCapLabels: string[];
    capSummary: string | null;
    items: { id: string; label: string; ref: string; requirement: string }[];
  };
  rows: Record<Who, Row[]>;
  haveRequired: number;
  findings: Finding[];
  pending: number;
  asks: number;
  handled: number;
  docs: { name: string; error: string | null }[];
  safetyHits: { doc: string; page: string; text: string }[];
  chats: Record<Who, ChatMessage[]>;
  suggestions: Record<Who, string[]>;
  audit: { t: string; actor: string; action: string; detail: string }[];
  exportReady: boolean;
}

async function call(path: string, init?: RequestInit): Promise<CaseView> {
  const res = await fetch(`${API_URL}${path}`, init);
  if (!res.ok) throw new Error((await res.text()) || `${res.status} ${res.statusText}`);
  return res.json();
}

const post = (path: string, body?: unknown) =>
  call(path, {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

export const api = {
  state: () => call("/api/state", { cache: "no-store" }),
  reset: () => post("/api/reset"),
  confirm: () => post("/api/confirm"),
  submit: () => post("/api/submit"),
  sendQuestions: () => post("/api/send-questions"),
  accept: () => post("/api/accept"),
  leave: (findingId: string, text: string) => post("/api/leave", { findingId, text }),
  answer: (findingId: string, text: string) => post("/api/answer", { findingId, text }),
  decide: (findingId: string, decision: "accept" | "ask" | "ack") => post("/api/decide", { findingId, decision }),
  undo: (findingId: string) => post("/api/undo", { findingId }),
  question: (findingId: string, text: string) => post("/api/question", { findingId, text }),
  upload: (files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append("files", f));
    return call("/api/upload", { method: "POST", body: form });
  },
  exportUrl: (fmt: "json" | "csv") => `${API_URL}/api/export/${fmt}`,

  /** Send a chat message. `onDelta` gets Gemma's partial answer while it streams; resolves with the new state. */
  async chat(who: Who, text: string, onDelta: (text: string) => void): Promise<CaseView> {
    const res = await fetch(`${API_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ who, text }),
    });
    if (!res.ok || !res.body) throw new Error(`${res.status} ${res.statusText}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";
      for (const raw of events) {
        if (!raw.startsWith("data: ")) continue;
        const ev = JSON.parse(raw.slice(6));
        if (ev.type === "delta") onDelta(ev.text);
        else if (ev.type === "done") return ev.state as CaseView;
        else if (ev.type === "error") throw new Error(ev.message);
      }
    }
    throw new Error("The stream ended without a result");
  },
};
