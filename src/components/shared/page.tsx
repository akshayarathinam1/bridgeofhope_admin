"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/** Small uppercase label used above titles and on stat cards. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-[11px] font-semibold uppercase tracking-[0.08em]", className)}>{children}</p>;
}

export function PageHeader({ title, eyebrow, description, actions }: { title: string; eyebrow?: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <Eyebrow className="mb-1.5 text-orange">{eyebrow}</Eyebrow>}
        <h1 className="text-2xl font-semibold tracking-tight text-navy sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/**
 * One headline figure: uppercase label, icon tile, big value, a supporting line, and an
 * optional footer strip with two small figures.
 */
export function StatCard({
  label,
  icon,
  value,
  sub,
  footer,
  accent,
  loading,
}: {
  label: string;
  icon: ReactNode;
  value?: ReactNode;
  sub?: ReactNode;
  footer?: [ReactNode, ReactNode];
  accent?: boolean;
  loading?: boolean;
}) {
  return (
    <Card>
      <div className="flex-1 p-5">
        <div className="flex items-start justify-between gap-3">
          <Eyebrow className="pt-1 text-muted-foreground">{label}</Eyebrow>
          <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-control", accent ? "bg-orange-soft text-orange" : "bg-navy-soft text-navy")} aria-hidden>
            {icon}
          </span>
        </div>
        {loading ? (
          <>
            <Skeleton className="mt-3 h-7 w-32" />
            <Skeleton className="mt-3 h-3 w-24" />
          </>
        ) : (
          <>
            <p className="mt-2 text-[26px] font-semibold leading-tight tracking-tight tabular-nums text-navy">{value}</p>
            {sub && <div className="mt-2 text-xs text-muted-foreground">{sub}</div>}
          </>
        )}
      </div>
      {footer && !loading && (
        <div className="flex items-center justify-between gap-3 bg-page/70 px-5 py-2.5 text-xs text-muted-foreground">
          <span>{footer[0]}</span>
          <span className="text-right font-medium text-navy">{footer[1]}</span>
        </div>
      )}
    </Card>
  );
}

/** Centered spinner for a block that's still loading. */
export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div
      role="status"
      suppressHydrationWarning
      className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"
    >
      <Spinner aria-hidden role={undefined} /> {label}…
    </div>
  );
}

/**
 * "Nothing here yet" block: an icon tile, a title, a line saying where the data comes from, and
 * the next step. `compact` is for blocks inside a dashboard card.
 */
export function EmptyState({
  title,
  description,
  action,
  icon,
  compact,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  compact?: boolean;
}) {
  return (
    <Empty className={compact ? "px-4 py-8" : "px-6 py-14"}>
      <EmptyHeader>
        {icon && (
          <EmptyMedia variant="icon" className="mb-1 size-10 rounded-control bg-orange-soft text-orange [&_svg]:size-5!" aria-hidden>
            {icon}
          </EmptyMedia>
        )}
        <EmptyTitle className="text-sm text-navy">{title}</EmptyTitle>
        {description && <EmptyDescription className="text-[13px]">{description}</EmptyDescription>}
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return (
    <EmptyState
      title="This couldn't be loaded"
      description={message}
      action={onRetry && <Button variant="outline" onClick={onRetry}>Try again</Button>}
    />
  );
}
