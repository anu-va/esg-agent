"use client";

import type { ComponentProps, ReactNode } from "react";

import { Button } from "@/components/motion/button";
import { cn } from "@/lib/utils";

/** Compact beUI button: small, square-ish corners, quiet border. */
export function Btn({ className, variant = "outline", ...props }: ComponentProps<typeof Button>) {
  return (
    <Button
      size="sm"
      variant={variant}
      sound={false}
      className={cn(
        "h-7 gap-1.5 rounded-md px-2.5 text-[13px] font-medium [&_svg]:size-3.5",
        variant === "outline" && "border border-border bg-background text-foreground shadow-[0_1px_1px_rgba(0,0,0,0.03)] hover:bg-muted/60",
        className,
      )}
      {...props}
    />
  );
}

/** Small grey label, like a type tag in a table. */
export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 items-center rounded-[5px] bg-muted px-1.5 text-[12px] font-medium text-foreground/80", className)}>
      {children}
    </span>
  );
}

/** Reference code (e.g. "VSME B3"), styled like an ID chip. */
export function Code({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-5 shrink-0 items-center rounded-[5px] bg-primary/10 px-1.5 text-[12px] font-medium text-primary">
      {children}
    </span>
  );
}

export type Tone = "green" | "red" | "amber" | "blue" | "zinc";
const DOT: Record<Tone, string> = {
  green: "bg-emerald-500",
  red: "bg-rose-500",
  amber: "bg-amber-500",
  blue: "bg-primary",
  zinc: "bg-neutral-300",
};

/** Status as a chip with a coloured dot: readable without shouting. */
export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="inline-flex h-5 items-center gap-1.5 whitespace-nowrap rounded-[5px] bg-muted px-1.5 text-[12px] font-medium text-foreground/80">
      <span className={cn("size-1.5 rounded-full", DOT[tone])} />
      {children}
    </span>
  );
}

/** A titled block inside the main panel. */
export function Section({ title, desc, action, children, flush }: {
  title: string;
  desc?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  /** Let a table run edge to edge. */
  flush?: boolean;
}) {
  return (
    <section className="border-b border-border last:border-b-0">
      <div className="flex items-start gap-4 px-4 pb-2 pt-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-medium">{title}</h3>
          {desc && <p className="mt-0.5 text-[13px] text-muted-foreground">{desc}</p>}
        </div>
        {action}
      </div>
      <div className={flush ? "pb-1" : "px-4 pb-4"}>{children}</div>
    </section>
  );
}

/** A quiet one-line notice. */
export function Notice({ icon, tone = "muted", children }: { icon: ReactNode; tone?: "muted" | "warn" | "ok"; children: ReactNode }) {
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-[13px] [&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0",
        tone === "muted" && "bg-muted/60 text-foreground/80",
        tone === "warn" && "bg-amber-500/8 text-amber-900",
        tone === "ok" && "bg-emerald-500/8 text-emerald-900",
      )}
    >
      {icon}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="px-4 py-12 text-center">
      <div className="text-[13px] font-medium">{title}</div>
      <div className="mt-1 text-[13px] text-muted-foreground">{text}</div>
    </div>
  );
}

/** Dense table matching the rest of the panel: 13px text, hairline rows. */
export function DataTable({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-y border-border bg-muted/30 text-left text-[12px] text-muted-foreground">
            {head.map((h, i) => (
              <th key={i} className="h-8 px-4 font-medium first:pl-4">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:px-4 [&_td]:py-2 [&_td]:align-middle [&_tr]:border-b [&_tr]:border-border [&_tr:last-child]:border-b-0">
          {children}
        </tbody>
      </table>
    </div>
  );
}
