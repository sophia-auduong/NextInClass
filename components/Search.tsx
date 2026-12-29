"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Go } from "@/components/App";
import type { Hit } from "@/lib/data";

export default function Search({ hits, big }: { hits: Hit[]; big?: boolean }) {
  const [q, setQ] = useState(""), [i, setI] = useState(0), [open, setOpen] = useState(false);
  // The longer list of drug names loads only once someone uses the box.
  const [names, setNames] = useState<Hit[]>([]), asked = useRef(false);
  const load = () => { if (asked.current) return; asked.current = true; import("@/data/generated/names.json").then((m) => { const have = new Set(hits.flatMap((h) => h.keys.toLowerCase().split("|"))); setNames((m.default as unknown as string[][]).filter(([n]) => !have.has(n.toLowerCase())).map(([n, g, c]) => ({ label: g ? `${n} (${g})` : n, type: `Drug, ${c}`, href: `/explore/?${new URLSearchParams({ q: n, as: "drug" })}`, keys: `${n}|${g}` }))); }).catch(() => { asked.current = false; }); };
  const router = useRouter(), input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === "/" && !(e.target as HTMLElement).closest("input,select,textarea,dialog")) { e.preventDefault(); input.current?.focus(); } };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  }, []);
  const s = q.trim().toLowerCase().replace(/’/g, "'");
  const score = (h: Hit) => Math.min(...h.keys.toLowerCase().split("|").filter(Boolean).map((k) => (k === s ? 0 : k.startsWith(s) ? 1 : k.includes(s) ? 2 : 9)));
  const found = s ? [...hits, ...(s.length > 1 ? names : [])].map((h) => [score(h), h] as const).filter(([n]) => n < 9).sort((a, b) => a[0] - b[0]).slice(0, 8).map(([, h]) => h) : [];
  if (s.length > 1) found.push({ label: `Search all diseases and drugs for “${q.trim()}”`, type: "Live", href: `/explore/?q=${encodeURIComponent(q.trim())}`, keys: "" });
  const show = open && found.length > 0;
  const go = () => { if (found[i]) { router.push(found[i].href); setOpen(false); setQ(""); } };
  return (
    <div className={big ? "search big" : "search"} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <input ref={input}
        type="search" role="combobox" aria-label="Search a company, disease, mechanism or drug" aria-expanded={show} aria-controls="hits" aria-activedescendant={show && found[i] ? `hit-${i}` : undefined}
        placeholder={big ? "Company, disease, or drug name" : "Company, disease or drug"} value={q} autoFocus={big} autoComplete="off"
        onFocus={() => { load(); setOpen(true); }} onChange={(e) => { load(); setQ(e.target.value); setI(0); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setI((n) => Math.min(n + 1, found.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setI((n) => Math.max(n - 1, 0)); }
          if (e.key === "Escape") setOpen(false);
          if (e.key === "Enter") go();
        }} />
      {big && <button type="button" onClick={go}><span>Search</span><Go /></button>}
      {show && (
        // Safari doesn't focus a clicked link, so without this the box loses focus and the list closes before the click lands.
        <ul id="hits" role="listbox" onMouseDown={(e) => e.preventDefault()}>
          {found.map((h, n) => (
            <li key={h.href + h.label} id={`hit-${n}`} role="option" aria-selected={n === i}>
              <Link href={h.href} onClick={() => { setOpen(false); setQ(""); }}><span>{h.label}</span><small>{h.type}</small></Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
