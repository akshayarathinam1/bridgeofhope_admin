import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-page px-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Bridge of Hope Foundation" className="mb-10 h-12 w-auto" />
      <p className="text-sm font-semibold uppercase tracking-[0.12em] text-orange">Error 404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy">This page doesn&apos;t exist</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">The link may be old, or the page may have moved. Everything you need is on the dashboard.</p>
      <Button asChild className="mt-8">
        <Link href="/">Go to dashboard</Link>
      </Button>
    </main>
  );
}
