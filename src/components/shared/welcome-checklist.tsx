"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface ChecklistStep {
  id: string;
  title: string;
  description: string;
  href: string;
  /** Label on the step's button, e.g. "Add program". */
  cta: string;
  icon: ReactNode;
  /** undefined while the data that answers it is still loading. */
  done: boolean | undefined;
}

/**
 * Getting-started card for a user's first visits: a few steps with a progress bar.
 * Steps tick themselves off from real data where there is any, otherwise once opened from here.
 */
export function WelcomeChecklist({
  name,
  intro,
  steps,
  onOpenStep,
  onDismiss,
}: {
  name?: string;
  intro: string;
  steps: ChecklistStep[];
  onOpenStep: (id: string) => void;
  onDismiss: () => void;
}) {
  const doneCount = steps.filter((s) => s.done).length;
  const allDone = steps.every((s) => s.done);
  const percent = Math.round((doneCount / steps.length) * 100);

  return (
    <Card className="mb-6 overflow-hidden" aria-labelledby="welcome-title">
      <div className="flex items-start justify-between gap-3 border-b border-line bg-orange-soft/60 px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 id="welcome-title" className="text-base font-semibold text-navy">
            {allDone ? "You're all set" : `Welcome to the Bridge of Hope admin${name ? `, ${name}` : ""}`}
          </h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {allDone ? "You've done the first steps. You can close this guide." : intro}
          </p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onDismiss} aria-label="Close the welcome guide" className="text-grey hover:text-navy">
          <X />
        </Button>
      </div>

      <div className="px-5 pt-4 sm:px-6">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{doneCount} of {steps.length} done</span>
          <span className="tabular-nums">{percent}%</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-navy-soft" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount} aria-label="Getting started progress">
          <div className="h-full rounded-full bg-orange transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <ol className="divide-y divide-line px-5 sm:px-6">
        {steps.map((step) => (
          <li key={step.id} className="flex items-start gap-3 py-4 sm:items-center">
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-control [&_svg]:size-[18px]",
                step.done ? "bg-success-soft text-success" : "bg-navy-soft text-navy",
              )}
              aria-hidden
            >
              {step.done ? <Check /> : step.icon}
            </span>
            {/* On phones the button sits under the text; from sm up it moves to the right. */}
            <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-4">
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm font-medium text-navy", step.done && "text-muted-foreground line-through decoration-grey/50")}>{step.title}</p>
                <p className="mt-0.5 text-[13px] text-muted-foreground">{step.description}</p>
              </div>
              <div className="shrink-0">
                {step.done === undefined ? (
                  <Skeleton className="h-8 w-24" />
                ) : step.done ? (
                  <span className="text-xs font-medium text-success">Done</span>
                ) : (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={step.href} onClick={() => onOpenStep(step.id)}>{step.cta}</Link>
                  </Button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      {allDone && (
        <div className="flex justify-end border-t border-line px-5 py-3 sm:px-6">
          <Button variant="navy" size="sm" onClick={onDismiss}>Close guide</Button>
        </div>
      )}
    </Card>
  );
}
