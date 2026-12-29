"use client";
import Copies from "@/components/Copies";
import Name from "@/components/Name";
import { generic } from "@/lib/generic";
import { plain } from "@/lib/taken";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Cited, Ends, Go, Out, Share, Src, Stage } from "@/components/App";
import Field from "@/components/Field";
import Lanes, { Cards } from "@/components/Lanes";
import { Kind } from "@/components/Tags";
import Trail from "@/components/Trail";
import type { Hit } from "@/lib/data";
import type { Crowd, Written } from "@/lib/lite";
import { patent } from "@/lib/patents";
import { other } from "@/lib/revenue";
import { act, known, lookup, plainKey, type Known, type Live, type Mode } from "@/lib/live";

const TRY = ["Asthma", "Lupus", "Obesity", "Breast cancer", "Semaglutide", "Dupixent"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const when = (d: string) => { const x = d.replace(/-/g, ""); return `${MON[+x.slice(4, 6) - 1]} ${x.slice(0, 4)}`; };

export default function LiveSearch({ hits, companies, areas, written, crowds }: { crowds: Record<string, Crowd>; written: Written; hits: Hit[]; companies: Record<string, string>; areas: Record<string, string> }) {
  const p = useSearchParams(), router = useRouter(), q = (p.get("q") ?? "").trim(), as = p.get("as"), mode = as === "drug" || as === "disease" ? as : null;
  const go = (v: string, m?: Mode) => { if (v.trim()) router.push(`/explore/?${new URLSearchParams({ q: v.trim(), ...(m ? { as: m } : {}) })}`, { scroll: false }); };
  const co = p.get("co") ?? "", area = p.get("area") ?? "", from: [string, string][] = companies[co] ? [[companies[co], `/company/${co}/`], ...(areas[area] ? [[areas[area], `/company/${co}/${area}/`] as [string, string]] : [])] : [];
  return (
    <>
      {q && from.length > 0 && <Trail steps={from} here={q} />}
      {!q && <><h1>Search any disease or drug</h1><form className="ask" role="search" key={q} onSubmit={(e) => { e.preventDefault(); go(String(new FormData(e.currentTarget).get("q"))); }}><input name="q" type="search" aria-label="Disease or drug" placeholder="Any disease or drug" defaultValue={q} maxLength={80} /><button type="submit">Search</button></form>
      <div className="tabs" role="group" aria-label="Examples">{TRY.map((t) => <button type="button" key={t} onClick={() => go(t)}>{t}</button>)}</div></>}
      {q && <Results key={`${q}|${mode}`} companies={Object.keys(companies).length} drugs={hits} written={written} crowds={crowds} q={q} mode={mode} go={go} hit={hits.find((h) => h.keys.toLowerCase().split("|").includes(q.toLowerCase()))} />}
      <p className="muted">Live from ClinicalTrials.gov and the FDA. Few results? Try the medical name.</p>
    </>
  );
}
/** The site's own list of approved brands, loaded once, for approvals the FDA's search files leave out. */
let shelf: Promise<Known> | null = null;
const book = () => shelf ??= import("@/data/generated/names.json").then((m) => { const b: Known = new Map(); for (const [brand, generic, company, sold, date, url] of m.default as unknown as [string, string, string, 0 | 1, string?, string?][]) if (sold && url) { const x = { brand, generic, company, date: date || null, url }; b.set(plainKey(brand), x); if (generic && !b.has(plainKey(generic))) b.set(plainKey(generic), x); } return b; }).catch(() => { shelf = null; return new Map(); });
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
type Made = { t: string; m: string | null; c: string };
const PROTEIN = /antibod|protein|peptide|vaccine/i, NCI = "https://evsexplore.semantics.cancer.gov/evsexplore/concept/ncit/";
/** Two databases describe the same drug. Use the finer wording only when they agree on the kind of drug. */
const agree = (a: string | null | undefined, b: string) => !a || (/small molecule/i.test(a) ? /small molecule|degrader/.test(b) : /antibody/i.test(a) ? /antibody/.test(b) : /protein|peptide/i.test(a) ? PROTEIN.test(b) : /cell/i.test(a) ? /cell/.test(b) : true);
type Topic = { t: string; a: string[]; s: string; u: string };
/** Summary first, for anything searched. Says plainly what hasn't been checked. */
function InBrief({ r, fresh, written, crowd, wait }: { crowd?: Crowd; wait: boolean; written: Written; r: Live; fresh: Live["found"] }) {
  const [t, set] = useState<Topic | null | undefined>(undefined), dis = r.mode === "disease", first = [...r.approved].filter((a) => a.date).sort((a, b) => a.date!.localeCompare(b.date!))[0];
  useEffect(() => { if (!dis) return; const names = [r.q, ...r.also].map((x) => x.toLowerCase()); import("@/data/generated/topics.json").then((m) => { const all = m.default as Topic[]; for (const q of names) { const x = all.find((x) => x.t.toLowerCase() === q) ?? all.find((x) => x.a.some((a) => a.toLowerCase() === q)); if (x) return set(x); } set(null); }); }, [dis, r.q, r.also]);
  const [nci, setNci] = useState<Made | null>(null);
  useEffect(() => { if (dis) return; const ks = [r.q, r.approved[0]?.brand ?? ""].map((s) => s.toLowerCase()); import("@/data/generated/made.json").then((m) => { const all = m.default as unknown as Record<string, Made | null>; setNci(ks.map((k) => all[k]).find(Boolean) ?? null); }); }, [dis, r.q, r.approved]);
  // The FDA's own drug class stands in when ChEMBL is slow or has no match.
  const [fda, setFda] = useState<string | null>(null), [sort, setSort] = useState<string | null>(null);
  useEffect(() => { if (dis) return; const ks = [r.q, r.approved.length === 1 ? r.approved[0].brand : ""].map((s) => s.toLowerCase()); import("@/data/generated/rivals.json").then((m) => { const b = (m.default.brands as unknown as { n: string; h: string | null; m: string | null }[]).find((x) => ks.includes(x.n.toLowerCase())); setFda(b?.h ?? null); setSort(b?.m ?? null); }); }, [dis, r.q, r.approved]);
  const own = written[r.q.toLowerCase()] ?? (!dis && r.approved.length === 1 ? written[r.approved[0].brand.toLowerCase()] : undefined), ok = nci && agree(r.about?.type, nci.t) ? nci : null;
  const type = own?.type ?? ok?.t ?? sort ?? r.about?.type ?? null, does = own?.does ?? r.about?.does ?? act(fda), target = r.about?.target ?? fda;
  const sales = dis ? null : other(r.q), ends = dis ? null : patent(r.q, r.approved.length === 1 ? r.approved[0].brand : null);
  const late = r.found.filter((f) => f.phase === "Phase 3").length, find = (w: string) => `https://pubmed.ncbi.nlm.nih.gov/?${new URLSearchParams({ term: `${r.q} ${w} United States`, "filter": "pubt.review" })}`;
  const stage = r.approved.length ? "Marketed" : late ? "Phase 3" : r.found.length ? "Phase 2" : null, maker = first?.company ?? r.sponsors[0];
  return (
    <section className="glance" aria-label="Summary"><div className="bar"><h2>In brief</h2><Src /></div>{((own && !own.reviewed) || (dis && crowd?.draft)) && <span className="tag">Draft for your review</span>}
      {dis ? <p className="what">{t === undefined ? "Looking up a description…" : t ? <>{t.s}<Cited><small><Out href={t.u}>NIH MedlinePlus: {t.t}</Out></small></Cited></> : "No plain-language NIH description matches this name."}</p>
        : <p className="what">{type ? cap(type) : "Drug"}{maker ? ` from ${maker}` : ""}{does ? ` that ${does}` : ""}.{!wait && !type && " Type not listed."}{!wait && !does && !target && " Target not listed."}</p>}
      <dl className="facts">{dis ? <>
        <div><dt>US patients</dt><dd>{crowd ? <><b>{crowd.us.text}</b><small>{crowd.us.who}</small><Cited><small><Out href={crowd.us.url}>{crowd.us.source}</Out>{crowd.us.also && <>, <Out href={crowd.us.also.url}>{crowd.us.also.source}</Out></>}</small></Cited></> : <>We haven’t added this yet. <Out href={find("prevalence")}>Search PubMed reviews</Out></>}</dd></div>
        <div><dt>Is it growing?</dt><dd>{crowd ? <><b className="trend">{crowd.trend.dir !== "mixed" && <Go dir={crowd.trend.dir as "up" | "flat" | "down"} />}{crowd.trend.label}</b><small>{crowd.trend.text}</small><Cited><small><Out href={crowd.trend.url}>{crowd.trend.source}</Out></small></Cited></> : <>We haven’t added this yet. <Out href={find("prevalence trends")}>Search PubMed reviews</Out></>}</dd></div>
        <div><dt>Approved drugs</dt><dd>{r.fdaDown ? "FDA database didn’t answer" : `${r.approved.length} brands mention it on their FDA label`}</dd></div>
        <div><dt>In trials</dt><dd>{fresh.length} drugs not yet approved, {fresh.filter((f) => f.phase === "Phase 3").length} of them in phase 3</dd></div>
        {r.sponsors.length > 0 && <div><dt>Most active</dt><dd>{r.sponsors.slice(0, 3).join(", ")}</dd></div>}
      </> : <>
        {r.label && <div><dt>Approved for</dt><dd>{r.label.first.length > 170 ? `${r.label.first.slice(0, 165).replace(/\s\S*$/, "")}…` : `${r.label.first}.`}<details className="wording"><summary>Full FDA wording</summary><small>{r.label.full} <Cited><Out href={r.label.url}>FDA label, {when(r.label.date)}</Out></Cited></small></details></dd></div>}
        {!r.label && r.page && <div><dt>Approved for</dt><dd><Out href={r.page}>See the {r.page.includes("dailymed") ? "FDA label" : "FDA page"}</Out></dd></div>}
        <div><dt>Type</dt><dd>{type ? <Kind t={cap(type)} /> : wait ? "Looking up…" : "Not listed"}</dd></div>
        {r.label?.route && <div><dt>Taken as</dt><dd>{plain(r.label.route)}</dd></div>}
        <div><dt>Made by</dt><dd>{maker ?? "Not listed"}</dd></div>
        {stage === "Marketed" && <div><dt>Share of sales</dt><dd>{sales ? <Share v={sales} /> : <>Not checked yet. <Out href={`https://www.sec.gov/edgar/search/#/${new URLSearchParams({ q: `"${r.q}"`, forms: "10-K,20-F" })}`}>Search company filings</Out></>}</dd></div>}
        {ends && <div><dt>US patent ends</dt><dd><Ends v={ends} /></dd></div>}
        <div><dt>Stage</dt><dd>{stage ? <Stage s={stage} /> : "No active trials or US approval found"}</dd></div>
        <div><dt>How it works</dt><dd>{target ?? (does ? cap(does) : wait ? "Looking up…" : "Not listed")}</dd></div>
        {first && <div><dt>First US approval</dt><dd>{when(first.date!)}</dd></div>}
        <div><dt>Being tested in</dt><dd>{r.found.length ? `${r.found.length} ${r.found.length === 1 ? "disease" : "diseases"}` : "No active phase 2 or 3 company trials"}</dd></div>
      </>}</dl>
      <Cited><small>Sources: ClinicalTrials.gov, FDA{r.about?.url && <>, <Out href={r.about.url}>ChEMBL</Out></>}{own ? <>, <Out href={own.url}>{own.source}</Out></> : ok && <>, <Out href={NCI + ok.c}>National Cancer Institute</Out></>}</small></Cited>
    </section>
  );
}
function Results({ q, mode, go, hit, written, crowds, companies, drugs }: { crowds: Record<string, Crowd>; companies: number; drugs: Hit[]; written: Written; q: string; mode: Mode | null; go: (q: string, m?: Mode) => void; hit?: Hit }) {
  const [r, setR] = useState<Live | null>(null), [wait, setWait] = useState(true), [err, setErr] = useState(false), [n, retry] = useState(0);
  const [tab, setTab] = useState<"found" | "approved">("found"), [sort, setSort] = useState("stage"), [fresh, setFresh] = useState(true), [late, setLate] = useState(false);
  useEffect(() => {
    const c = new AbortController(); setErr(false);
    book().then((b) => lookup(q, mode, new Date().toLocaleDateString("en-CA"), c.signal, b)).then((x) => { setR(x); x.more.then((about) => { if (c.signal.aborted) return; if (about) setR((o) => o && { ...o, about }); setWait(false); }); if (!x.found.length && x.approved.length) setTab("approved"); }).catch(() => { if (!c.signal.aborted) setErr(true); });
    return () => c.abort();
  }, [q, mode, n]);
  if (err) return <p className="empty" role="alert">The government databases didn’t answer. <button type="button" className="clear" onClick={() => retry(n + 1)}>Try again</button></p>;
  if (!r) return <p className="empty" role="status">Looking up {q}…</p>;
  const dis = r.mode === "disease", isNew = r.found.filter((f) => !dis || !known(f.name, r.approved));
  let list = (fresh ? isNew : r.found).filter((f) => !late || f.phase === "Phase 3");
  if (sort === "date") list = list.filter((f) => f.next).sort((a, b) => a.next!.localeCompare(b.next!));
  const pick = (t: "found" | "approved") => setTab(t);
  // One matching brand gives the page its full name, whichever name was searched. Several brands share some generics, so then the search stays as typed.
  const mine = dis ? [] : r.approved.filter((a) => plainKey(a.brand) === plainKey(q)), same = dis || mine.length ? mine : r.approved.filter((a) => plainKey(a.generic) === plainKey(q)), named = same.length === 1 ? same[0] : null;
  return (
    <section className="live" aria-label={`Results for ${q}`}>
      <h1>{named ? <Name n={named.brand} g={named.generic} /> : cap(q)}</h1>
      <p><span className="tag">Live and unreviewed</span> {hit && <Link href={hit.href}>See our reviewed page for {hit.label}</Link>}</p>
      <InBrief r={r} fresh={isNew} written={written} crowd={crowds[r.q.toLowerCase()]} wait={wait} />
      {!dis && <Field key={q} names={[q, ...r.approved.map((a) => a.brand)]} companies={companies} hits={drugs} />}
      {!dis && <Copies brand={named?.brand ?? q} />}
      <div className="views" role="group" aria-label="View"><button type="button" aria-pressed={tab === "found"} onClick={() => pick("found")}>{dis ? "In the pipeline" : "Being tested in"} ({list.length})</button><button type="button" aria-pressed={tab === "approved"} onClick={() => pick("approved")}>FDA approved ({r.approved.length})</button></div>
      <div className="view" key={tab}>
        {tab === "found" ? <>
          <div className="filters"><div className="toggles" role="group" aria-label="Filters"><button type="button" aria-pressed={late} onClick={() => setLate(!late)}>Phase 3 only</button>{dis && <button type="button" aria-pressed={fresh} onClick={() => setFresh(!fresh)}>Hide already approved</button>}</div>
            <label className="sel"><span>Sort</span><select value={sort} onChange={(e) => setSort(e.target.value)}><option value="stage">Latest stage first</option><option value="date">Soonest trial date first</option></select></label></div>
          {!list.length ? <p className="empty">No active company trials match.</p> : <Lanes key={`${late}${fresh}${sort}`} cap={8} lanes={["Phase 3", "Phase 2"].map((ph) => ({ id: ph, title: <Stage s={ph} />, items: list.filter((f) => f.phase === ph).map((f) => ({ id: f.name, name: f.name, sub: f.company, body: <><dl className="tall"><div><dt>Next trial date</dt><dd>{f.next ? when(f.next) : "Not listed"}</dd></div><div><dt>Trials</dt><dd>{f.trials}</dd></div></dl><div className="acts"><button type="button" className="name" onClick={() => go(f.name, dis ? "drug" : "disease")}>Look up {f.name}</button><Out href={`https://clinicaltrials.gov/study/${f.nct}`}>Trial record</Out></div></> })) }))} />}
        </> : r.fdaDown ? <p className="empty">The FDA database didn’t answer. Trials still loaded.</p> : !r.approved.length ? <p className="empty">No FDA label uses this exact name.</p>
          : <Cards flat cap={12} items={r.approved.map((a) => ({ id: a.brand, name: a.brand, generic: a.generic, sub: a.company, body: <><dl className="tall">{!generic(a.brand, a.generic) && <div><dt>Medical name</dt><dd>{a.generic || "Not listed"}</dd></div>}<div><dt>First US approval, any use</dt><dd>{a.date ? when(a.date) : "Not listed"}</dd></div></dl><div className="acts"><button type="button" className="name" onClick={() => go(a.brand, "drug")}>Look up {a.brand}</button></div></> }))} />}
        <details className="more"><summary>What to know about these results</summary><ul className="pts">{r.also.length > 0 && <li>Also searched: {r.also.join(", ")}.</li>}
          {tab === "found" ? <><li>Only active phase 2 and 3 trials run by companies.</li><li>{dis ? "Some entries are add-on or comparison drugs, not new launches." : "Some trials use this as the comparison drug."}</li><li>The same drug can appear under a code name and a real name.</li>{r.capped && <li>Very large search: only the first 3,000 trials were read.</li>}</>
            : <><li>{dis ? "Matched on the words in each label’s “uses” section." : "Matched on brand or ingredient name."}</li>{dis && <li>Brand-new approvals can take weeks to appear.</li>}<li>A few labels mention a disease without being approved for it.</li><li>The date is the drug’s first approval for any use.</li></>}
        </ul></details>
      </div>
    </section>
  );
}
