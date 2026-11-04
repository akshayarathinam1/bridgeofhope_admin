"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, HandHeart, Mail, Search, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Spinner } from "@/components/ui/spinner";
import { leaveUnsaved } from "@/hooks/use-unsaved-changes";
import { adminsApi, donationsApi, enquiriesApi, transactionsApi } from "@/lib/api/endpoints/admin";
import { useSession } from "@/lib/auth/session";
import { formatINR, shortId } from "@/lib/format";
import { navFor } from "@/lib/nav";

const PER_GROUP = 5;

/**
 * Ctrl+K (⌘K on Mac) search: jump to a page, or find a donation, transaction, enquiry or
 * administrator by name, email or ID. Records only come from modules the role can open.
 */
export function CommandMenu() {
  const router = useRouter();
  const { role, can } = useSession();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(t);
  }, [text]);

  const searching = query.length >= 2;
  const active = open && searching;
  const donations = useRecordSearch("donations", query, active && can("donations.view"), donationsApi.list);
  const transactions = useRecordSearch("transactions", query, active && can("transactions.view"), transactionsApi.list);
  const enquiries = useRecordSearch("enquiries", query, active && can("enquiries.manage"), enquiriesApi.list);
  const admins = useRecordSearch("admins", query, active && can("admins.manage"), adminsApi.list);
  const loading = searching && [donations, transactions, enquiries, admins].some((r) => r.isFetching);

  const pages = (role ? navFor(role) : []).filter((item) => item.label.toLowerCase().includes(text.trim().toLowerCase()));
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

  function go(href: string) {
    setOpen(false);
    leaveUnsaved(() => router.push(href));
  }

  function close(next: boolean) {
    setOpen(next);
    if (!next) {
      setText("");
      setQuery("");
    }
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} className="hidden h-9 w-56 justify-start gap-2 px-3 font-normal text-muted-foreground shadow-none md:inline-flex lg:w-64">
        <Search aria-hidden />
        <span className="flex-1 text-left">Search…</span>
        <kbd className="rounded border bg-page px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted-foreground">{isMac ? "⌘K" : "Ctrl K"}</kbd>
      </Button>
      <Button variant="ghost" size="icon" aria-label="Search" onClick={() => setOpen(true)} className="md:hidden">
        <Search className="size-5" aria-hidden />
      </Button>

      <CommandDialog open={open} onOpenChange={close} title="Search" description="Find a page, donation, transaction, enquiry or administrator.">
        {/* Results come from the server, so cmdk's own filtering is off. */}
        <Command shouldFilter={false}>
        <CommandInput value={text} onValueChange={setText} placeholder="Search pages, donors, transaction IDs…" />
        <CommandList>
          <CommandEmpty>{loading ? <span className="inline-flex items-center gap-2"><Spinner aria-hidden role={undefined} /> Searching…</span> : searching ? "Nothing matches that search." : "Type at least 2 letters to search records."}</CommandEmpty>

          {pages.length > 0 && (
            <CommandGroup heading="Pages">
              {pages.map((item) => (
                <CommandItem key={item.href} value={`page ${item.href}`} onSelect={() => go(item.href)}>
                  <item.icon aria-hidden /> {item.label}
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {searching && (
            <>
              <Results heading="Donations" items={donations.data?.results} render={(d) => (
                <CommandItem key={d.id} value={`donation ${d.id}`} onSelect={() => go(`/donations?open=${d.id}`)}>
                  <HandHeart aria-hidden />
                  <Line title={d.donor_name} meta={`${formatINR(d.amount_inr)} · #${shortId(d.id)}`} />
                </CommandItem>
              )} />
              <Results heading="Transactions" items={transactions.data?.results} render={(t) => (
                <CommandItem key={t.id} value={`transaction ${t.id}`} onSelect={() => go(`/transactions?open=${t.id}`)}>
                  <ArrowLeftRight aria-hidden />
                  <Line title={t.id} meta={`${t.donor_name} · ${formatINR(t.amount_inr)}`} />
                </CommandItem>
              )} />
              <Results heading="Enquiries" items={enquiries.data?.results} render={(e) => (
                <CommandItem key={e.id} value={`enquiry ${e.id}`} onSelect={() => go(`/enquiries?open=${e.id}`)}>
                  <Mail aria-hidden />
                  <Line title={e.full_name} meta={e.subject} />
                </CommandItem>
              )} />
              <Results heading="Administrators" items={admins.data?.results} render={(u) => (
                <CommandItem key={u.id} value={`admin ${u.id}`} onSelect={() => go(`/admins?search=${encodeURIComponent(u.username)}`)}>
                  <UserRound aria-hidden />
                  <Line title={[u.first_name, u.last_name].filter(Boolean).join(" ") || u.username} meta={u.email} />
                </CommandItem>
              )} />
            </>
          )}
        </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}

/** One module's matches for the search box, fetched only while the menu is open. */
function useRecordSearch<T>(key: string, query: string, enabled: boolean, list: (q: { search: string; page: number }) => Promise<{ results: T[] }>) {
  return useQuery({ queryKey: ["search", key, query], queryFn: () => list({ search: query, page: 1 }), enabled, staleTime: 15_000 });
}

function Results<T>({ heading, items, render }: { heading: string; items: T[] | undefined; render: (item: T) => ReactNode }) {
  if (!items?.length) return null;
  return <CommandGroup heading={heading}>{items.slice(0, PER_GROUP).map(render)}</CommandGroup>;
}

function Line({ title, meta }: { title: string; meta: string }) {
  return (
    <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
      <span className="truncate font-medium text-navy">{title}</span>
      <span className="shrink-0 truncate text-xs text-muted-foreground">{meta}</span>
    </span>
  );
}
