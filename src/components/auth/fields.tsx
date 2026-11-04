"use client";

import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/** Label above an input group whose leading addon is a coloured icon tile. */
export function IconField({ id, label, icon, tone, trailing, children }: { id: string; label: string; icon: ReactNode; tone: "navy" | "orange"; trailing?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="font-semibold">{label}</Label>
      <InputGroup className="h-12 bg-page/60">
        <InputGroupAddon className="pl-2">
          <span className={cn("flex size-8 items-center justify-center rounded-md text-white [&>svg]:size-4", tone === "navy" ? "bg-navy" : "bg-orange")} aria-hidden>
            {icon}
          </span>
        </InputGroupAddon>
        {children}
        {trailing && <InputGroupAddon align="inline-end">{trailing}</InputGroupAddon>}
      </InputGroup>
    </div>
  );
}

export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <Button
      type="submit"
      variant="navy"
      size="lg"
      disabled={busy}
      className="group mt-1 h-12 w-full rounded-xl bg-linear-to-b from-navy to-navy-dark text-[15px] font-semibold shadow-lg shadow-navy/25 hover:shadow-navy/40 disabled:opacity-70"
    >
      {busy && <Spinner aria-hidden role={undefined} />}
      {children}
      {!busy && <ChevronRight className="transition-transform group-hover:translate-x-0.5" aria-hidden />}
    </Button>
  );
}
