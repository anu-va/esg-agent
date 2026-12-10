"use client";

import { Check, Circle, CircleAlert, CircleCheck, Download, Eye, FileText, Hourglass, MessageCircleQuestion, Send, Upload, ShieldAlert, Undo2 } from "lucide-react";
import { useState, type ReactNode } from "react";

import { FileUpload, type FileUploadItem } from "@/components/motion/file-upload";
import { Textarea } from "@/components/ui/textarea";
import { api, type CaseView, type Finding } from "@/lib/api";

import { Btn, Chip, Code, DataTable, Empty, Notice, Section, Status, type Tone } from "./ui";

export type Role = "analyst" | "supplier";
export type View = "overview" | "data" | "activity";
/** Runs an API call, shows a busy state and stores the returned case. */
export type Run = (fn: () => Promise<CaseView>, busyLabel?: string) => Promise<void>;

/** "FY2025 (1 Jan – 31 Dec 2025)" → "FY2025"; a date range stays as it is. */
const periodShort = (p: string | null) => (p ?? "").split(" (")[0];

const SEVERITY: Record<Finding["severity"], Tone> = { high: "red", medium: "amber", low: "zinc", info: "zinc" };
const ACTOR: Record<CaseView["stage"], Role | null> = {
  DRAFT: "analyst", SUPPLIER: "supplier", REVIEW: "analyst", FOLLOWUP: "supplier", ACCEPTED: null,
};

// ----------------------------------------------------------------------------- next step: one strip, one main action
export function NextStep({ c, role, run }: { c: CaseView; role: Role; run: Run }) {
  const actor = ACTOR[c.stage];
  const r = c.request;
  let eyebrow = "Your turn";
  let title = "";
  let desc = "";
  let cta: ReactNode = null;
  let progress: number | null = null;

  if (c.stage === "ACCEPTED") {
    eyebrow = "Complete";
    title = `${r.supplier}'s ${periodShort(r.period)} data is accepted`;
    desc = "The normalised dataset, its sources and the audit trail are exported.";
    if (role === "analyst" && c.exportReady)
      cta = (
        <div className="flex gap-1.5">
          <a href={api.exportUrl("csv")}><Btn>CSV</Btn></a>
          <a href={api.exportUrl("json")}><Btn variant="primary"><Download />Download JSON</Btn></a>
        </div>
      );
  } else if (actor !== role) {
    const who = actor === "supplier" ? "the supplier" : "BuyerCo's analyst";
    const what = { DRAFT: "to send a data request", SUPPLIER: "to upload and check their documents",
      REVIEW: "to review the submission", FOLLOWUP: "to answer the follow-up questions" }[c.stage];
    eyebrow = "Waiting";
    title = `Waiting for ${who} ${what}`;
    desc = "Nothing to do here yet. This view updates when they're done.";
  } else if (c.stage === "DRAFT") {
    if (r.nextField) {
      title = "Set up the data request";
      desc = "Answer the assistant. The request fills in as you go.";
      progress = [r.supplier, r.period, r.headcount, r.vehicles, r.contact].filter((v) => v != null).length;
    } else {
      title = "Review the request and send it";
      desc = `${r.required} required and ${r.optional} optional data points for ${r.contact}. Nothing is sent until you confirm.`;
      cta = <Btn variant="primary" onClick={() => run(api.confirm)}><Send />Confirm & send</Btn>;
    }
  } else if (c.stage === "SUPPLIER" || c.stage === "FOLLOWUP") {
    const need = c.findings.filter((f) => f.status === "open").length;
    const asked = c.findings.filter((f) => f.status === "asked").length;
    let label = "";
    let primary = true;
    if (c.stage === "FOLLOWUP") {
      title = asked ? `Answer BuyerCo's ${asked} question(s)` : "Send your answers to BuyerCo";
      desc = "Write an answer, upload a document or tell the assistant a corrected figure.";
      label = "Send answers";
    } else if (!c.docs.length) {
      title = "Upload your documents";
      desc = "The checklist below shows which documents BuyerCo needs. Upload what you have.";
      cta = <Btn variant="primary" onClick={() => document.querySelector<HTMLInputElement>("main input[type=file], section input[type=file]")?.click()}><Upload />Upload documents</Btn>;
    } else if (need) {
      title = `${need} item(s) need your input`;
      desc = "They're marked in the checklist below. Fix what you can, then submit.";
      label = "Submit anyway";
      primary = false;
    } else {
      title = "Everything checks out";
      desc = "Submit to BuyerCo, or add more documents first.";
      label = "Submit to BuyerCo";
    }
    if (label) cta = <Btn variant={primary ? "primary" : "outline"} onClick={() => run(api.submit)}><Send />{label}</Btn>;
  } else if (c.stage === "REVIEW") {
    if (c.pending) {
      title = `Decide ${c.pending} item(s)`;
      desc = "Only judgement calls reach you. Accept, ask the supplier, or acknowledge each one.";
    } else if (c.asks) {
      title = `Send ${c.asks} question(s) to the supplier`;
      desc = "You can edit each question before sending.";
      cta = <Btn variant="primary" onClick={() => run(api.sendQuestions)}><Send />Send questions</Btn>;
    } else {
      title = "All items decided";
      desc = "Accepting exports the dataset with its sources and the audit trail.";
      cta = <Btn variant="primary" onClick={() => run(api.accept)}><Check />Accept data</Btn>;
    }
  }

  return (
    <div className="flex flex-col gap-2.5 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[13px]">
          <span className={`size-1.5 rounded-full ${eyebrow === "Your turn" ? "bg-primary" : eyebrow === "Complete" ? "bg-emerald-500" : "bg-neutral-300"}`} />
          <span className="shrink-0 whitespace-nowrap text-muted-foreground">{eyebrow}</span>
          <span className="font-medium">{title}</span>
        </div>
        <p className="mt-0.5 pl-3.5 text-[13px] text-muted-foreground">{desc}</p>
      </div>
      {progress !== null && (
        <div className="flex shrink-0 items-center gap-2 text-[12px] text-muted-foreground">
          <div className="flex gap-0.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className={`h-1 w-4 rounded-full ${i < progress! ? "bg-primary" : "bg-border"}`} />
            ))}
          </div>
          {progress} of 5
        </div>
      )}
      {cta && <div className="shrink-0">{cta}</div>}
    </div>
  );
}

// ----------------------------------------------------------------------------- shared sections
function RequestSections({ c }: { c: CaseView }) {
  const r = c.request;
  const sent = c.stage !== "DRAFT";
  const fields: [string, string, string | null][] = [
    ["supplier", "Supplier", r.supplier],
    ["period", "Reporting period", r.period],
    ["headcount", "Employees", r.headcount != null ? r.headcount.toLocaleString() : null],
    ["vehicles", "Own vehicles / fuel use", r.vehicles],
    ["contact", "Contact", r.contact],
  ];
  return (
    <>
      <Section
        title="Data request"
        desc={sent ? `Opened ${r.sentAt} · recipient ${r.contact}` : "Filled in from your answers to the assistant"}
        action={<Status tone={sent ? "green" : "zinc"}>{sent ? "Open" : "Draft"}</Status>}
        flush
      >
        <DataTable head={["Field", "Value"]}>
          {fields.map(([key, label, val]) => (
            <tr key={key}>
              <td className="w-56 text-muted-foreground">{label}</td>
              <td>{val ?? (key === r.nextField ? <span className="text-primary">Asking now…</span> : <span className="text-muted-foreground">—</span>)}</td>
            </tr>
          ))}
        </DataTable>
      </Section>
      {r.headcount != null && (
        <Section
          title="What will be requested"
          desc={`${r.capSummary ?? ""} Flagged for awareness, not a legal determination.`}
          flush
        >
          <DataTable head={["Data point", "Requirement"]}>
            {r.items.map((it) => (
              <tr key={it.id}>
                <td><span className="flex items-center gap-2"><Code>{it.ref}</Code>{it.label}</span></td>
                <td><Chip>{it.requirement}</Chip></td>
              </tr>
            ))}
          </DataTable>
        </Section>
      )}
    </>
  );
}

function DataPoints({ c, role }: { c: CaseView; role: Role }) {
  const rows = c.rows[role];
  if (!rows.length) return <Empty title="No data points yet" text="They appear once the request is set up." />;
  return (
    <DataTable head={["Data point", "Value", "Source", "Status"]}>
      {rows.map((row) => (
        <tr key={row.id}>
          <td><span className="flex items-center gap-2"><Code>{row.ref}</Code><span className="truncate">{row.label}</span></span></td>
          <td className="whitespace-nowrap">
            {row.value || <span className="text-muted-foreground">—</span>}
            {row.raw && <div className="text-[12px] text-muted-foreground">as written: {row.raw}</div>}
          </td>
          <td className="max-w-56"><div className="truncate text-muted-foreground" title={row.source}>{row.source}</div></td>
          <td title={row.note || undefined}><Status tone={row.color}>{row.status}</Status></td>
        </tr>
      ))}
    </DataTable>
  );
}

function Activity({ c }: { c: CaseView }) {
  if (!c.audit.length) return <Empty title="No activity yet" text="Every action by people, Python and Gemma is logged here." />;
  return (
    <DataTable head={["Time", "Actor", "Action"]}>
      {c.audit.map((a, i) => (
        <tr key={i}>
          <td className="w-20 whitespace-nowrap font-mono text-[12px] text-muted-foreground">{a.t.slice(11, 19)}</td>
          <td className="w-24"><Chip>{a.actor}</Chip></td>
          <td>
            {a.action}
            {a.detail && <div className="line-clamp-2 text-[12px] text-muted-foreground">{a.detail}</div>}
          </td>
        </tr>
      ))}
    </DataTable>
  );
}

// ----------------------------------------------------------------------------- analyst
function FindingRow({ f, run }: { f: Finding; run: Run }) {
  const [question, setQuestion] = useState(f.question ?? "");
  const decided = f.status === "accepted" || f.status === "acknowledged";
  return (
    <div className="border-b border-border px-4 py-3 last:border-b-0">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
            <Status tone={SEVERITY[f.severity]}>{f.severity}</Status>
            <span className="font-medium">{f.title}</span>
            <span className="text-muted-foreground">{f.where}</span>
            {f.status === "answered" && <Chip>Supplier answered</Chip>}
          </div>
          <p className="mt-1 text-[13px] text-muted-foreground">{f.message}</p>
          {f.quote && (
            <p className="mt-1.5 truncate text-[12px] text-muted-foreground" title={`${f.quote} — ${f.source}`}>
              “{f.quote}” <span className="text-muted-foreground/70">· {f.source}</span>
            </p>
          )}
          {f.supplierNote && <p className="mt-1.5 text-[13px]"><span className="text-muted-foreground">Supplier:</span> {f.supplierNote}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {decided || f.decision === "ask" ? (
            <>
              <Status tone={f.decision === "ask" ? "blue" : "green"}>
                {f.decision === "ask" ? "Will ask" : f.status === "accepted" ? "Accepted" : "Acknowledged"}
              </Status>
              <Btn variant="ghost" aria-label="Undo" onClick={() => run(() => api.undo(f.id))}><Undo2 /></Btn>
            </>
          ) : f.ackOnly ? (
            <Btn onClick={() => run(() => api.decide(f.id, "ack"))}>Acknowledge</Btn>
          ) : (
            <>
              <Btn onClick={() => run(() => api.decide(f.id, "ask"), "Gemma is drafting the question…")}>Ask supplier</Btn>
              <Btn onClick={() => run(() => api.decide(f.id, "accept"))}><Check />Accept</Btn>
            </>
          )}
        </div>
      </div>
      {f.decision === "ask" && (
        <Textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onBlur={() => question !== f.question && run(() => api.question(f.id, question))}
          aria-label="Question to the supplier"
          className="mt-2 min-h-14 text-[13px]"
        />
      )}
    </div>
  );
}

function AnalystOverview({ c, run }: { c: CaseView; run: Run }) {
  if (c.stage === "DRAFT") return <RequestSections c={c} />;
  if (c.stage === "SUPPLIER") {
    const open = c.findings.filter((f) => f.status === "open").length;
    return (
      <>
        <div className="px-4 pt-4">
          <Notice icon={<Hourglass />}>
            The supplier is working on it: {c.docs.length} document(s) uploaded, {open} item(s) being fixed with them directly.
            You only see what needs a decision.
          </Notice>
        </div>
        <RequestSections c={c} />
      </>
    );
  }
  const items = c.findings.filter((f) => ["routed", "answered"].includes(f.status) || (["accepted", "acknowledged"].includes(f.status) && f.decidedByAnalyst));
  const asked = c.findings.filter((f) => f.status === "asked");
  if (c.stage === "REVIEW")
    return (
      <Section title="Review queue" desc={`${c.handled} issue(s) were handled with the supplier before reaching you.`} flush>
        <div className="border-t border-border">
          {items.length ? items.map((f) => <FindingRow key={`${f.id}:${f.status}:${f.decision}`} f={f} run={run} />)
            : <Empty title="Nothing to decide" text="Every issue was fixed with the supplier before it reached you." />}
        </div>
      </Section>
    );
  if (c.stage === "FOLLOWUP")
    return (
      <Section title="Questions sent" desc="The agent re-checks each answer when the supplier responds." flush>
        <DataTable head={["Question", "Status"]}>
          {asked.map((f) => (
            <tr key={f.id}><td>{f.question}</td><td className="w-28"><Status tone="amber">Waiting</Status></td></tr>
          ))}
        </DataTable>
      </Section>
    );
  return (
    <div className="p-4">
      <Notice icon={<Check />} tone="ok">Accepted. The Data points and Activity views show what was accepted and why.</Notice>
    </div>
  );
}

// ----------------------------------------------------------------------------- supplier
function Answer({ f, run }: { f: Finding; run: Run }) {
  const [text, setText] = useState("");
  return (
    <div className="mt-2 space-y-2 pl-7">
      {f.supplierOwnNote && <p className="text-[13px] text-muted-foreground">Your answer: {f.supplierOwnNote}</p>}
      <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Explain the figure or how it was calculated…" className="min-h-14 text-[13px]" />
      <Btn disabled={!text.trim()} onClick={() => run(() => api.answer(f.id, text)).then(() => setText(""))}>Save answer</Btn>
    </div>
  );
}

function Documents({ c, run }: { c: CaseView; run: Run }) {
  const [queue, setQueue] = useState<FileUploadItem[]>([]);
  const add = async (items: FileUploadItem[], files: File[]) => {
    setQueue(items.map((i) => ({ ...i, status: "uploading" })));
    await run(() => api.upload(files), `Reading ${files.length} document(s) with Gemma…`);
    setQueue([]);
  };

  return (
    <Section
      title={c.docs.length ? "Your documents" : "Upload documents"}
      desc="PDF, Word, Excel, CSV, text, or scans and photos. Drop several at once."
      action={c.docs.length > 0 ? <Chip>{c.docs.length} read</Chip> : undefined}
    >
      <div className="space-y-3">
        {!c.canReadDocs && <Notice icon={<ShieldAlert />} tone="warn">Gemma is not configured. Add OPENROUTER_API_KEY to .env to read documents.</Notice>}
        <FileUpload
          value={queue}
          onValueChange={setQueue}
          onFilesAdded={add}
          multiple
          accept=".pdf,.docx,.xlsx,.csv,.txt,.md,.png,.jpg,.jpeg"
          title="Drop documents here"
          description="or browse your files"
          classNames={{ dropzone: "rounded-lg border-dashed shadow-none py-4" }}
        />
        {c.docs.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {c.docs.map((d) => (
              <Chip key={d.name} className={d.error ? "bg-amber-500/10 text-amber-800" : "font-normal text-muted-foreground"}>
                <span title={d.error ?? undefined}>{d.name}</span>
              </Chip>
            ))}
          </div>
        )}
      </div>
    </Section>
  );
}

// The documents a supplier usually has, and which requested items each one covers. Plain language first:
// suppliers think in files ("my electricity bill"), not data point codes.
const DOC_GROUPS: { doc: string; hint: string; ids: string[] }[] = [
  { doc: "Energy bills and fuel invoices", hint: "Total energy used (electricity plus fuels such as gas or diesel), electricity used, and the renewable share (fuel mix or green tariff certificate).", ids: ["B3_TOTAL_ENERGY", "B3_ELECTRICITY", "B3_RENEWABLE_PCT"] },
  { doc: "Carbon or emissions calculation", hint: "Scope 1 (fuel you burn yourself) and Scope 2 (purchased electricity). The calculation spreadsheet is best.", ids: ["B3_SCOPE1", "B3_SCOPE2_LB", "X_SCOPE3"] },
  { doc: "HR or payroll summary", hint: "Number of employees, and recordable work accidents (or your safety log).", ids: ["B8_HEADCOUNT", "B9_ACCIDENTS"] },
  { doc: "Water bills", hint: "Total water used in the period.", ids: ["B6_WATER"] },
  { doc: "Waste contractor report", hint: "Total waste collected in the period.", ids: ["B7_WASTE"] },
  { doc: "Anti-bribery policy or legal register", hint: "Any corruption or bribery convictions. A statement that there were none is enough.", ids: ["B11_CONVICTIONS"] },
  { doc: "Reporting period", hint: "No separate file needed: read from any document that states the dates it covers.", ids: ["B1_PERIOD"] },
];

/** Ask the supplier assistant something (sends it to the chat). */
export type Ask = (text: string) => void;

function SupplierSteps({ c }: { c: CaseView }) {
  const need = c.findings.some((f) => f.status === "open");
  const uploaded = c.docs.length > 0;
  const steps = [
    { label: "Upload your documents", done: uploaded },
    { label: "Fix anything flagged", done: uploaded && !need },
    { label: "Submit to BuyerCo", done: false },
  ];
  const current = steps.findIndex((s) => !s.done);
  return (
    <ol className="mt-3 grid gap-1.5 sm:grid-cols-3">
      {steps.map((s, i) => (
        <li key={s.label}
          className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[13px] ${i === current ? "border-primary/40 bg-primary/5 font-medium" : "border-border text-muted-foreground"}`}>
          <span className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-medium ${s.done ? "bg-emerald-500 text-white" : i === current ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
            {s.done ? <Check className="size-3" /> : i + 1}
          </span>
          {s.label}
        </li>
      ))}
    </ol>
  );
}

function AskAssistant() {
  const focusChat = () => {
    const box = document.querySelector<HTMLTextAreaElement>("aside textarea");
    box?.scrollIntoView({ behavior: "smooth", block: "center" });
    box?.focus();
  };
  return (
    <div className="flex items-start gap-3 rounded-lg bg-primary/[0.06] px-3 py-2.5 text-[13px]">
      <MessageCircleQuestion className="mt-0.5 size-4 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="font-medium">Not sure about something? Ask the assistant.</div>
        <p className="mt-0.5 text-muted-foreground">
          It can explain any item, tell you which document usually has a figure, or record a figure you type in.
          It never makes up numbers for you.
        </p>
        <Btn className="mt-2" onClick={focusChat}>Ask a question</Btn>
      </div>
    </div>
  );
}

/** One requested item inside a document group: found, missing, or needing the supplier's input. */
function ItemRow({ c, id, run, onAsk }: { c: CaseView; id: string; run: Run; onAsk: Ask }) {
  const row = c.rows.supplier.find((x) => x.id === id);
  const item = c.request.items.find((x) => x.id === id);
  if (!row || !item) return null;
  const optional = item.requirement !== "Required";
  const issue = c.findings.find((f) => f.dp === id && f.status === "open");
  const found = row.color === "green";
  const icon = issue ? <CircleAlert className="size-4 text-amber-500" />
    : found ? <CircleCheck className="size-4 text-emerald-500" />
    : row.color === "blue" ? <Eye className="size-4 text-primary" />
    : <Circle className="size-4 text-neutral-300" />;
  const state = issue ? null
    : row.value ? <>{row.value}<span className="text-muted-foreground/70"> · {row.source}</span></>
    : row.status === "—" ? "Not found yet" : row.status;
  return (
    <li className="py-1.5">
      <div className="flex items-start gap-2.5 text-[13px]">
        <span className="mt-px shrink-0">{icon}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className={found ? "" : "font-medium"}>{row.label}</span>
            {optional && <Chip>{item.requirement}</Chip>}
            {state && <span className="min-w-0 truncate text-muted-foreground" title={row.source || undefined}>{state}</span>}
          </div>
          {issue && (
            <div className="mt-1 rounded-md bg-amber-500/[0.07] px-2.5 py-2">
              <p className="text-amber-900"><span className="font-medium">{issue.title}.</span> {issue.message}</p>
              <p className="mt-1 text-muted-foreground">Upload a document that shows it, type the figure in the chat, or leave it for BuyerCo.</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Btn onClick={() => onAsk(`How do I fix "${issue.title}" for ${issue.where}?`)}><MessageCircleQuestion />Ask the assistant</Btn>
                <Btn onClick={() => run(() => api.leave(issue.id, issue.leaveNote))}>{issue.leaveLabel}</Btn>
              </div>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function WhatToUpload({ c, run, onAsk }: { c: CaseView; run: Run; onAsk: Ask }) {
  const wanted = new Set(c.request.items.map((i) => i.id));
  const groups = DOC_GROUPS.map((g) => ({ ...g, ids: g.ids.filter((id) => wanted.has(id)) })).filter((g) => g.ids.length);
  const found = (id: string) => c.rows.supplier.find((x) => x.id === id)?.color === "green";
  const required = c.request.items.filter((i) => i.requirement === "Required");
  const done = required.filter((i) => found(i.id)).length;
  return (
    <Section
      title="What to upload"
      desc={c.docs.length ? "Each item ticks off as the assistant finds it in your documents."
        : "The documents BuyerCo needs. Upload whatever you have; one file can cover several items."}
      action={<Chip>{done} of {required.length} ready</Chip>}
      flush
    >
      <ul className="border-t border-border">
        {groups.map((g) => {
          const req = g.ids.filter((id) => c.request.items.find((i) => i.id === id)?.requirement === "Required");
          const got = req.filter(found).length;
          const attention = c.findings.some((f) => f.status === "open" && f.dp && g.ids.includes(f.dp));
          return (
            <li key={g.doc} className="border-b border-border px-4 py-3 last:border-b-0">
              <div className="flex items-start gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted"><FileText className="size-3.5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium">{g.doc}</span>
                    <span className="ml-auto shrink-0">
                      {attention ? <Status tone="amber">Needs your input</Status>
                        : req.length && got === req.length ? <Status tone="green">Done</Status>
                        : got ? <Status tone="zinc">{got} of {req.length}</Status> : null}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">{g.hint}</p>
                  {c.docs.length ? (
                    <ul className="mt-1">
                      {g.ids.map((id) => <ItemRow key={id} c={c} id={id} run={run} onAsk={onAsk} />)}
                    </ul>
                  ) : g.ids.some((id) => c.request.items.find((i) => i.id === id)?.requirement !== "Required") && (
                    <p className="mt-1 text-[12px] text-muted-foreground">
                      Optional: {g.ids.filter((id) => c.request.items.find((i) => i.id === id)?.requirement !== "Required")
                        .map((id) => c.request.items.find((i) => i.id === id)?.label).join(", ")}
                    </p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function SupplierOverview({ c, run, onAsk }: { c: CaseView; run: Run; onAsk: Ask }) {
  const r = c.request;
  if (c.stage === "DRAFT") return <Empty title="No request yet" text="BuyerCo's sustainability request will appear here once it is sent." />;
  if (c.stage === "REVIEW" || c.stage === "ACCEPTED") {
    const ok = c.stage === "ACCEPTED";
    return (
      <div className="p-4">
        <Notice icon={ok ? <Check /> : <Hourglass />} tone={ok ? "ok" : "muted"}>
          {ok ? `Accepted. BuyerCo has accepted your ${periodShort(r.period)} data. Nothing else is needed.`
            : "Submitted. BuyerCo is reviewing your data. You'll be asked if anything needs a follow-up."}
        </Notice>
      </div>
    );
  }
  const asked = c.findings.filter((f) => f.status === "asked");
  const fileIssues = c.findings.filter((f) => f.status === "open" && !f.dp);
  return (
    <>
      {c.stage === "FOLLOWUP" ? (
        <Section title="BuyerCo's questions" desc="Answer here, upload a document that shows the figure, or tell the assistant a corrected figure.">
          {asked.length === 0 && <p className="text-[13px] text-muted-foreground">All questions answered. Press Send answers above.</p>}
          <div className="space-y-4">
            {asked.map((f, i) => (
              <div key={f.id}>
                <div className="flex gap-2.5 text-[13px]">
                  <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-medium">{i + 1}</span>
                  <span>{f.question}</span>
                </div>
                <Answer f={f} run={run} />
              </div>
            ))}
          </div>
          <div className="mt-4"><AskAssistant /></div>
        </Section>
      ) : (
        <section className="border-b border-border px-4 py-4">
          <h2 className="text-[15px] font-medium">BuyerCo needs your sustainability data for {periodShort(r.period)}</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            No forms to fill in. Upload the documents you already have and the assistant reads the figures out of them.
            You check everything before it goes to BuyerCo.
            {r.beyondCapLabels.length > 0 &&
              ` These items go beyond what BuyerCo may require from a company of your size under the EU value-chain cap, so you have a right to decline them: ${r.beyondCapLabels.join(", ")}.`}
          </p>
          <SupplierSteps c={c} />
          <div className="mt-3"><AskAssistant /></div>
        </section>
      )}

      {c.stage === "SUPPLIER" && <WhatToUpload c={c} run={run} onAsk={onAsk} />}

      <Documents c={c} run={run} />

      {fileIssues.length > 0 && (
        <div className="space-y-2 px-4 pb-4">
          {fileIssues.map((f) => (
            <Notice key={f.id} icon={<CircleAlert />} tone="warn">
              <span className="font-medium">{f.where}:</span> {f.message}
              <div className="mt-2"><Btn onClick={() => run(() => api.leave(f.id, f.leaveNote))}>{f.leaveLabel}</Btn></div>
            </Notice>
          ))}
        </div>
      )}

      {c.safetyHits.length > 0 && (
        <div className="px-4 pb-4">
          <Notice icon={<ShieldAlert />} tone="warn">
            {c.safetyHits[0].doc} ({c.safetyHits[0].page}) contains text addressed to an AI reviewer. It was ignored and changed nothing. BuyerCo will be told.
          </Notice>
        </div>
      )}
    </>
  );
}

// ----------------------------------------------------------------------------- body of the main panel
export function PanelBody({ c, role, view, run, onAsk }: { c: CaseView; role: Role; view: View; run: Run; onAsk: Ask }) {
  if (view === "data") return <DataPoints c={c} role={role} />;
  if (view === "activity") return <Activity c={c} />;
  return role === "analyst" ? <AnalystOverview c={c} run={run} /> : <SupplierOverview c={c} run={run} onAsk={onAsk} />;
}
