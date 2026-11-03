"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

/** Search box that reports its value after the user pauses typing. */
export function SearchInput({ onSearch, placeholder, label }: { onSearch: (q: string) => void; placeholder: string; label: string }) {
  const [value, setValue] = useState("");
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => onSearch(value.trim()), 300);
    return () => clearTimeout(t);
  }, [value, onSearch]);
  return (
    <InputGroup className="sm:w-72">
      <InputGroupInput type="search" aria-label={label} value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} />
      <InputGroupAddon>
        <Search aria-hidden />
      </InputGroupAddon>
    </InputGroup>
  );
}

/** Row of filters above a table, inside its card. */
export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:px-6">{children}</div>;
}

export function DateRange({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) {
  return (
    <div className="flex w-full items-center gap-2 sm:w-auto">
      <Input type="date" aria-label="From date" value={from} max={to || undefined} onChange={(e) => onChange(e.target.value, to)} className="min-w-0 flex-1 sm:w-38 sm:flex-none" />
      <span className="text-grey" aria-hidden>–</span>
      <Input type="date" aria-label="To date" value={to} min={from || undefined} onChange={(e) => onChange(from, e.target.value)} className="min-w-0 flex-1 sm:w-38 sm:flex-none" />
    </div>
  );
}
