"use client";

import Link from "next/link";
import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { errorMessage } from "@/lib/hooks";

/** A page crashed while rendering. The sidebar and top bar stay, so people can move on. */
export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Card>
      <Empty className="px-6 py-16">
        <EmptyHeader>
          <EmptyMedia className="mb-1 flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
            <TriangleAlert className="size-6" aria-hidden />
          </EmptyMedia>
          <EmptyTitle className="text-base text-navy">This page ran into a problem</EmptyTitle>
          <EmptyDescription className="text-[13px]">{errorMessage(error)}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row justify-center gap-2">
          <Button onClick={() => retry()}>Try again</Button>
          <Button variant="outline" asChild>
            <Link href="/">Go to dashboard</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </Card>
  );
}
