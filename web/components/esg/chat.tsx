"use client";

import { ArrowUpRight, Building2, Sparkles } from "lucide-react";
import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";

import { Message, MessageContent, MessageScroller, MessageTyping } from "@/components/agents/message";
import { MessageBubble, MessageBubbleContent } from "@/components/agents/message-bubble";
import { PromptInput } from "@/components/agents/prompt-input";
import type { ChatMessage, Who } from "@/lib/api";

function Markdown({ children }: { children: string }) {
  return (
    <div className="prose-chat text-[13px] leading-relaxed">
      <ReactMarkdown>{children}</ReactMarkdown>
    </div>
  );
}

/** The tool trace under each agent reply: which Python tools and Gemma calls ran. */
function Steps({ steps }: { steps: string[] }) {
  if (!steps.length) return null;
  return (
    <details className="group mt-1.5 text-[12px] text-muted-foreground">
      <summary className="inline-flex cursor-pointer select-none list-none items-center gap-1 hover:text-foreground">
        <span className="transition-transform group-open:rotate-90">›</span> {steps.length} agent step{steps.length > 1 ? "s" : ""}
      </summary>
      <ul className="mt-1.5 space-y-1 border-l border-border pl-3 font-mono text-[11px] leading-snug">
        {steps.map((s, i) => (
          <li key={i} className="break-words">
            <span className={s.startsWith("GEMMA") ? "text-violet-600" : "text-emerald-700"}>{s.split(" ")[0]}</span>{" "}
            {s.split(" ").slice(1).join(" ")}
          </li>
        ))}
      </ul>
    </details>
  );
}

function Bubble({ msg, streaming }: { msg: ChatMessage; streaming?: boolean }) {
  const user = msg.role === "user";
  return (
    <Message from={msg.role}>
      <MessageContent>
        {/* Assistant replies read as plain text; only the user's turns sit in a bubble. */}
        <MessageBubble variant={user ? "soft" : "ghost"} className={user ? "py-2 text-[13px] leading-relaxed" : ""}>
          <MessageBubbleContent>
            {msg.content ? <Markdown>{msg.content + (streaming ? " ▍" : "")}</Markdown> : <MessageTyping />}
          </MessageBubbleContent>
        </MessageBubble>
        {!user && <Steps steps={msg.steps} />}
      </MessageContent>
    </Message>
  );
}

export function Chat({
  role,
  context,
  messages,
  pending,
  suggestions,
  busy,
  onSend,
}: {
  role: Who;
  /** Supplier the conversation is about, shown as a chip in the composer. */
  context: string | null;
  messages: ChatMessage[];
  /** The message being sent and Gemma's partial reply, shown until the server answers. */
  pending: { text: string; reply: string } | null;
  suggestions: string[];
  busy: boolean;
  onSend: (text: string) => void;
}) {
  // Keep the newest message in view when messages arrive or Gemma's reply streams in, and when `busy`
  // ends (the suggestions reappear below and shrink the viewport).
  const viewportRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    // After layout settles (markdown and step lists change the height), jump to the end.
    const id = requestAnimationFrame(() => el.scrollTo({ top: el.scrollHeight }));
    return () => cancelAnimationFrame(id);
  }, [messages.length, pending?.text, pending?.reply, role, busy]);

  return (
    <>
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3">
        <span className="flex size-7 items-center justify-center rounded-md bg-muted">
          <Sparkles className="size-3.5" />
        </span>
        <span className="text-[13px] font-medium">{role === "analyst" ? "Analyst assistant" : "Supplier assistant"}</span>
        <span className="ml-auto text-[12px] text-muted-foreground">Python decides · Gemma writes</span>
      </div>

      <MessageScroller viewportRef={viewportRef} className="min-h-0 flex-1" contentClassName="flex flex-col gap-5 px-4 py-5" busy={busy}>
        {messages.map((m, i) => (
          <Bubble key={i} msg={m} />
        ))}
        {pending && (
          <>
            <Bubble msg={{ role: "user", content: pending.text, steps: [] }} />
            <Bubble msg={{ role: "assistant", content: pending.reply, steps: [] }} streaming={!!pending.reply} />
          </>
        )}
      </MessageScroller>

      {suggestions.length > 0 && !busy && (
        <div className="shrink-0 px-2 pb-1">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSend(s)}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-foreground/80 transition-colors hover:bg-muted hover:text-foreground"
            >
              <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" />
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="shrink-0 border-t border-border px-3 pb-3 pt-2.5">
        {context && (
          <span className="mb-1.5 inline-flex h-6 items-center gap-1.5 rounded-md border border-border px-2 text-[12px] font-medium">
            <Building2 className="size-3" />
            {context}
          </span>
        )}
        <PromptInput
          minRows={1}
          maxRows={5}
          loading={busy}
          placeholder="Ask anything…"
          onSubmit={(text) => onSend(text)}
          className="rounded-none border-0 bg-transparent p-0 focus-within:border-transparent [&_textarea]:px-0 [&_textarea]:text-[13px]"
        />
      </div>
    </>
  );
}
