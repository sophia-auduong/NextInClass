"use client";
import { copiesOf } from "@/components/Copies";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Out, Stage } from "@/components/App";
import Board from "@/components/Board";
import Stack, { type Rival } from "@/components/Stack";
import Lanes, { type Lane } from "@/components/Lanes";
import type { Hit } from "@/lib/data";
import Fold from "@/components/Fold";
import { plain } from "@/lib/taken";

/** One brand from data/generated/rivals.json: company, how it works, targets, how it's taken, how often, boxed warning, diseases, first approval, label. */
type Brand = { n: string; g?: string; c: string; h: string | null; m: string | null; t: string[]; r: string | null; f: string | null | Record<string, string | null>; b: 0 | 1; d: string[]; a: string | null; u: string; of?: string };
type Coming = { n: string; c: string; m: string | null; p: 2 | 3; d: string[]; u: string };
type Data = { refreshed: string; diseases: Record<string, string>; parent: Record<string, string>; brands: Brand[]; coming: Coming[] };
const key = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");

/** Who a drug competes with, one disease at a time: same target first, then everything else. Never ordered by result. */
export default function Field({ names, companies, hits }: { names: string[]; companies: number; hits: Hit[] }) {
  const [data, setData] = useState<Data | null>(null), [pick, setPick] = useState<string | null>(null), [tab, setTab] = useState<"sold" | "trial">("sold");
  useEffect(() => { import("@/data/generated/rivals.json").then((m) => setData(m.default as unknown as Data)); }, []);
  if (!data) return <p className="empty" role="status">Looking up competitors…</p>;
  const ks = names.map(key), sold = ks.map((k) => data.brands.find((b) => key(b.n) === k)).find(Boolean), soon = sold ? undefined : data.coming.find((x) => ks.includes(key(x.n))), me = sold ?? soon;
  if (!me) return <section className="rivs"><h2>Competitors</h2><p className="empty">No list for this drug yet. Its use isn’t one we can match reliably.</p></section>;
  const d = pick && me.d.includes(pick) ? pick : me.d[0], wide = [d, data.parent[d]].filter(Boolean);
  const href = (n: string) => hits.find((h) => h.href.startsWith("/drug/") && h.keys.toLowerCase().split("|").includes(n.toLowerCase()))?.href ?? `/explore/?${new URLSearchParams({ q: n.replace(/\s*\([^)]*\)/g, ""), as: "drug" })}`;
  const field = data.brands.filter((b) => b.d.includes(d) && b !== sold && !(b.of && key(b.of) !== key(sold?.of ?? ""))).sort((a, b) => (b.a ?? "0").localeCompare(a.a ?? "0") || a.n.localeCompare(b.n));
  const copies = (n: string) => copiesOf(n).length;
  const trial = data.coming.filter((x) => x !== soon && x.d.some((y) => wide.includes(y))).sort((a, b) => a.n.localeCompare(b.n));
  const often = (b: Brand) => typeof b.f === "string" || !b.f ? b.f : b.f[d];
  const shared = (b: Brand) => !!sold && b.t.some((t) => sold.t.includes(t));
  const rival = (b: Brand): Rival => ({ id: b.n, name: b.n, generic: b.g, company: b.c, same: b !== sold && !!sold && b.c.split(" / ").some((c) => sold.c.includes(c)), copies: copies(b.n), type: b.m, kind: shared(b) ? "Same target or pathway" : b.t[0] ?? "Other", rank: shared(b) ? 0 : 1, how: b.h, often: often(b), taken: plain(b.r), boxed: b.b ? "Yes" : "No", more: [["First US approval", b.a ?? "Not listed"]],
    foot: <>{b !== sold && <Link href={href(b.n)}>Open {b.n}</Link>}<Out href={b.u.startsWith("http") ? b.u : `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${b.u}`}>{b.u.startsWith("http") ? "FDA page" : "FDA label"}</Out></> });
  const next = (x: Coming): Rival => ({ id: x.n + x.c, name: x.n, company: x.c, stage: `Phase ${x.p}`, type: x.m, kind: "Pipeline", rank: 1, how: null, often: null, taken: null, boxed: null, more: [], foot: <>{x !== soon && <Link href={href(x.n)}>Open {x.n}</Link>}<Out href={`https://clinicaltrials.gov/study/${x.u}`}>Trial record</Out></> });
  const self = sold ? rival(sold) : next(soon!);
  const lanes: Lane[] = ([3, 2] as const).map((ph) => ({ id: `p${ph}`, title: <Stage s={`Phase ${ph}`} />, items: trial.filter((x) => x.p === ph).map((x) => ({ id: x.n + x.c, name: x.n, sub: x.c, type: x.m, rival: next(x), body: <div className="acts"><Link href={href(x.n)}>Open {x.n}</Link><Out href={`https://clinicaltrials.gov/study/${x.u}`}>Trial record</Out></div> })) }));
  return (
    <Fold className="rivs" title="Competitors">{me.d.length > 1 && <label className="sel"><span>Disease</span><select value={d} onChange={(e) => setPick(e.target.value)}>{me.d.map((x) => <option key={x} value={x}>{data.diseases[x]}</option>)}</select></label>}
      <p className="muted">{data.diseases[d]}. Sorted automatically from FDA labels, so check before you quote it.</p>
      <Stack key={d} me={self}><div className="tabs" role="group" aria-label="Which competitors"><button type="button" aria-pressed={tab === "sold"} onClick={() => setTab("sold")}>On the market ({field.length})</button><button type="button" aria-pressed={tab === "trial"} onClick={() => setTab("trial")}>Still in the pipeline ({trial.length})</button></div>
      {tab === "sold" ? field.length ? <Board key={d} me={self} list={field.map(rival)} /> : <p className="empty">No other approved brand found for this disease.</p>
        : trial.length ? <><p className="muted">New drugs in active phase 2 and 3 trials{wide.length > 1 && `, for ${data.diseases[wide[1]].toLowerCase()} of any type`}. Covers the {companies} companies tracked here.</p><Lanes lanes={lanes} cap={8} /></>
        : <p className="empty">No new drugs in phase 2 or 3 found at the companies tracked here.</p>}</Stack>
    </Fold>
  );
}
