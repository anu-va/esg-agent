"use client";

import { Leaf } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Loader } from "@/components/motion/loader";
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { api, type CaseView, type Stage } from "@/lib/api";

import { Chat } from "./chat";
import { NextStep, PanelBody, type Role, type Run, type View } from "./panel";

const STEPS: { stage: Stage; label: string }[] = [
  { stage: "DRAFT", label: "Request" },
  { stage: "SUPPLIER", label: "Upload & fix" },
  { stage: "REVIEW", label: "Review" },
  { stage: "FOLLOWUP", label: "Follow-up" },
  { stage: "ACCEPTED", label: "Accepted" },
];

// beUI pill tabs, restyled as a quiet white pill on a hairline ring.
const TAB = "h-7 px-2.5 py-0 text-[13px] gap-1.5 [&>[data-tabs-label]]:text-foreground";
const PILL = "bg-background ring-1 ring-border shadow-[0_1px_2px_rgba(0,0,0,0.05)]";

function Stepper({ stage }: { stage: Stage }) {
  const current = STEPS.findIndex((s) => s.stage === stage);
  const done = stage === "ACCEPTED";
  return (
    <div className="flex items-center gap-2.5 text-[12px] text-muted-foreground">
      <div className="flex gap-0.5">
        {STEPS.map((s, i) => (
          <span key={s.stage} title={s.label}
            className={`h-1 w-5 rounded-full ${done || i < current ? "bg-foreground/70" : i === current ? "bg-primary" : "bg-border"}`} />
        ))}
      </div>
      <span>
        Step {current + 1} of 5 · <span className="text-foreground">{STEPS[current].label}</span>
      </span>
    </div>
  );
}

function Count({ n }: { n: number }) {
  return <span className="rounded bg-muted px-1 text-[11px] tabular-nums text-muted-foreground">{n}</span>;
}

export function AgentApp() {
  const [c, setCase] = useState<CaseView | null>(null);
  const [role, setRole] = useState<Role>("analyst");
  const [view, setView] = useState<View>("overview");
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, setPending] = useState<{ text: string; reply: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Every page load (including a hard refresh) starts a new request.
  useEffect(() => {
    api.reset().then(setCase).catch((e) => setError(String(e)));
  }, []);

  const run: Run = useCallback(async (fn, label = "Working…") => {
    setBusy(label);
    setError(null);
    try {
      setCase(await fn());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  const send = async (text: string) => {
    setPending({ text, reply: "" });
    setError(null);
    try {
      setCase(await api.chat(role, text, (reply) => setPending({ text, reply })));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPending(null);
    }
  };

  const switchRole = (r: Role) => {
    setRole(r);
    if (r === "supplier" && view === "activity") setView("overview");
  };

  if (!c)
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-[13px] text-muted-foreground">
        {error ? (
          <div className="max-w-md text-center">
            <div className="font-medium text-foreground">Can&apos;t reach the agent API</div>
            <div className="mt-1">Start it from the project folder with <code className="font-mono">.venv/bin/uvicorn server:app --port 8000</code>.</div>
          </div>
        ) : (
          <Loader variant="dots" label="Loading" />
        )}
      </div>
    );

  const r = c.request;
  const views: { id: View; label: string; count?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "data", label: "Data points", count: r.required + r.optional || undefined },
    ...(role === "analyst" ? [{ id: "activity" as View, label: "Activity", count: c.audit.length || undefined }] : []),
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-neutral-100 p-2 sm:p-4 lg:h-dvh lg:p-6">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-1.5 rounded-2xl border border-black/[0.06] bg-neutral-50 p-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_12px_32px_-12px_rgba(0,0,0,0.12)] lg:min-h-0 lg:flex-row">
        {/* ---------------------------------------------------------------- main panel */}
        <section className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background">
          <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
            <Leaf className="size-4 text-muted-foreground" />
            <h1 className="text-sm font-medium">Supplier data request</h1>
            {r.supplier && <span className="hidden truncate text-sm text-muted-foreground sm:inline">· {r.supplier}</span>}
            <div className="ml-auto flex items-center gap-1.5">
              <Tabs value={role} onValueChange={(v) => switchRole(v as Role)} variant="segment">
                <TabsList className="bg-muted p-0.5">
                  <TabsTrigger value="analyst" className={TAB} indicatorClassName={PILL}>Analyst</TabsTrigger>
                  <TabsTrigger value="supplier" className={TAB} indicatorClassName={PILL}>Supplier</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </header>

          {c.stage !== "DRAFT" && (
            <div className="flex h-12 shrink-0 items-center gap-3 px-3">
              <Tabs value={view} onValueChange={(v) => setView(v as View)} variant="pill">
                <TabsList className="bg-transparent p-0">
                  {views.map((v) => (
                    <TabsTrigger key={v.id} value={v.id} className={TAB} indicatorClassName={PILL}>
                      {v.label}{v.count !== undefined && <Count n={v.count} />}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <div className="ml-auto hidden md:block"><Stepper stage={c.stage} /></div>
            </div>
          )}

          <div className={c.stage === "DRAFT" ? "" : "border-t border-border"}>
            <NextStep c={c} role={role} run={run} />
          </div>

          {(busy || error) && (
            <div className={`flex items-center gap-2 border-b border-border px-4 py-2 text-[13px] ${error ? "text-destructive" : "text-muted-foreground"}`}>
              {busy && <Loader variant="dots" size={14} />}
              {error ?? busy}
            </div>
          )}

          {/* relative: keeps absolutely positioned children (the file input) inside the scroll area */}
          <div className="relative min-h-0 flex-1 lg:overflow-y-auto">
            <PanelBody c={c} role={role} view={c.stage === "DRAFT" ? "overview" : view} run={run} onAsk={(t) => !pending && !busy && send(t)} />
          </div>

          <footer className="flex h-11 shrink-0 items-center gap-4 border-t border-border px-4 text-[12px] text-muted-foreground">
            <span>{c.haveRequired} of {r.required || "—"} required</span>
            <span className="hidden sm:inline">{c.docs.length} document(s) read</span>
            {c.stage === "REVIEW" && c.pending > 0 && <span className="text-foreground">{c.pending} waiting for a decision</span>}
            <span className="ml-auto hidden md:inline">Gemma 4 31B · {c.mode}</span>
          </footer>
        </section>

        {/* ---------------------------------------------------------------- assistant */}
        <aside className="flex h-[78dvh] shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-background lg:h-auto lg:w-[400px]">
          <Chat
            role={role}
            context={r.supplier}
            messages={c.chats[role]}
            pending={pending}
            suggestions={c.suggestions[role]}
            busy={!!pending || !!busy}
            onSend={send}
          />
        </aside>
      </div>
    </div>
  );
}
