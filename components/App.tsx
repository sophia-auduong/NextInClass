"use client";
import Copies from "@/components/Copies";
import Name from "@/components/Name";
import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import Trail from "@/components/Trail";
import Stack, { type Rival } from "@/components/Stack";
import Board from "@/components/Board";
import Lanes, { type Lane } from "@/components/Lanes";
import { Kind, Warn } from "@/components/Tags";
import type { Lite } from "@/lib/lite";
import type { Patent } from "@/lib/patents";
import type { Revenue } from "@/lib/revenue";
import type { Watch } from "@/lib/watch";
import Fold from "@/components/Fold";

type Ctx = { rows: Lite[]; watch: Record<string, Watch[]>; get: (k: string) => Lite; open: (k: string) => void; picked: string[]; pick: (k: string) => void; versus: (a: string, b: string) => void; cites: boolean; setCites: (v: boolean) => void };
const C = createContext<Ctx>(null!);
export const useApp = () => useContext(C);
export const MAX = 3;
const STAGE = ["Marketed", "Filed", "Phase 3", "Phase 2"];
export const Out = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;
/** Source links stay out of the way until asked for. One switch covers the whole site. */
export const Cited = ({ children }: { children: React.ReactNode }) => useApp().cites ? <>{children}</> : null;
export function Src() {
  const { cites, setCites } = useApp();
  return <button type="button" className="clear" aria-pressed={cites} onClick={() => setCites(!cites)}>{cites ? "Hide sources" : "Show sources"}</button>;
}
/** The one arrow used across the site. */
export const Go = ({ dir = "flat" }: { dir?: "up" | "flat" | "down" }) => <svg className={`go-${dir}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17M13 5l7 7-7 7" /></svg>;
export const Stage = ({ s }: { s: string }) => <span className={`stage s${s === "Phase 1/2" ? 3 : STAGE.indexOf(s)}`}>{s}</span>;

/** Shows its phase in words, unless a column header already does (`plain`). */
export function Chip({ k, i = 0, plain }: { k: string; i?: number; plain?: boolean }) {
  const { get, open } = useApp(), r = get(k);
  return (
    <button type="button" className={`chip s${STAGE.indexOf(r.status)}`} style={{ "--i": i } as React.CSSProperties} onClick={() => open(k)}>
      {r.name}{!plain && <em>{r.status}</em>}
      <span className="peek" aria-hidden="true"><b><Name n={r.name} g={r.generic} /></b>{r.company}, {r.how === "Not stated" ? r.mechanism : r.how.startsWith("IV") ? r.how : r.how.toLowerCase()}<i>{r.result ? r.result.points ? `${r.result.drug} points ${r.result.tie ? "apart from" : "more than on"} ${r.result.versus}` : `${r.result.drug}% vs ${r.result.other}% on ${r.result.versus}` : r.next?.when ? `Next: ${r.next.when}` : "No result yet"}</i></span>
    </button>
  );
}

/** One dot per person: 100 people on the drug beside 100 on the comparison. */
export function People({ n, label, muted }: { n: number; label: string; muted?: boolean }) {
  return (
    <figure className={`people ${muted ? "muted-p" : ""}`}>
      <svg viewBox="0 0 100 100" role="img" aria-label={`${label}: ${n} in 100 people`}>{Array.from({ length: 100 }, (_, i) => {
        const row = 9 - Math.floor(i / 10);
        return <circle key={i} cx={(i % 10) * 10 + 5} cy={row * 10 + 5} r="3.7" className={i < n ? "on" : ""} style={{ "--i": i } as React.CSSProperties} />;
      })}</svg>
      <figcaption><b>{n}</b> in 100<span>{label}</span></figcaption>
    </figure>
  );
}
export function Result({ r }: { r: Lite }) {
  const e = r.result;
  if (!e) return null;
  if (e.points) return <p className="gain"><Go dir={e.tie ? "flat" : "up"} /><span><b>{e.drug}</b> points</span><span>{e.tie ? `apart from ${e.versus} on lung function: no worse, the trial’s goal` : `more lung function than on ${e.versus}, on average`}</span></p>;
  return <div className="pair"><People n={e.drug} label={`on ${r.name}`} /><People n={e.other} label={`on ${e.versus}`} muted /></div>;
}
export function Source({ r }: { r: Lite }) {
  const e = r.result!;
  const { cites } = useApp();
  return <small>{e.endpoint}{e.arm ? `, ${e.arm}` : ""}.{cites ? <> <Out href={e.src}>{e.srcName}</Out>{e.trialUrl && <>, <Out href={e.trialUrl}>trial record</Out></>}</> : !e.published && ` ${e.srcName}.`}</small>;
}
/** How much of the company's money comes from this one drug. */
export const Share = ({ v }: { v: Revenue }) => <span className="share"><b>{v.share}</b> of {v.company}’s {v.of}<i aria-hidden="true"><u style={{ width: `${Math.max(1, v.pct)}%` }} /></i><small>{v.line} {v.note && <>{v.note} </>}<Cited><Out href={v.url}>{v.source}</Out></Cited></small></span>;
/** When US protection ends. Cheaper copies can follow, so sales usually fall. */
export const Ends = ({ v }: { v: Patent }) => <>{v.short}{v.pending && <> <Out href={v.url}>(in progress)</Out></>}<small>{v.note && <>{v.note} </>}<Cited><Out href={v.url}>{v.source}</Out></Cited></small></>;
export const List = ({ items }: { items: string[] }) => <ul className="pts">{items.map((x) => <li key={x}>{x}</li>)}</ul>;
/** One short answer at a time: tap a tab to open it, tap again to close. */
export function Reading({ r, start = null }: { r: Lite; start?: string | null }) {
  const x = r.read, [tab, set] = useState<string | null>(start);
  const tabs = ([["For patients", x.patients], ["For the brand", x.brand], ["Considerations", x.careful], ["The trial", x.trial]] as [string, string[]][]).filter(([, v]) => v.length);
  const cur = tabs.find(([t]) => t === tab);
  return (
    <div className="reading">
      {x.testing ? <p className="line">Testing: {x.testing}</p> : x.line && <p className="line">{x.line}</p>}
      {tabs.length > 0 && <div className="tabs" role="group" aria-label={`About ${r.name}`}>{tabs.map(([t]) => <button type="button" key={t} aria-expanded={t === cur?.[0]} onClick={() => set(t === tab ? null : t)}>{t}</button>)}</div>}
      {cur && <div className="panel" key={cur[0]}><List items={cur[1]} />{cur[0] === "The trial" && x.more && <Cited><p className="muted"><Out href={x.more}>Source for the head-to-head trial</Out></p></Cited>}</div>}
    </div>
  );
}
export function PickButton({ k }: { k: string }) {
  const { picked, pick, get } = useApp(), on = picked.includes(k);
  return <button type="button" className="pick" aria-pressed={on} disabled={!on && picked.length >= MAX} aria-label={`Compare ${get(k).name}`} onClick={() => pick(k)}>{on ? "Added" : "Compare"}</button>;
}

function Modal({ show, onClose, label, className, children }: { show: boolean; onClose: () => void; label: string; className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (show && !d.open) d.showModal(); if (!show && d.open) d.close(); }, [show]);
  return <dialog ref={ref} className={className} aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}><div className="inner">{show && children}</div></dialog>;
}
function Drawer({ r, onClose }: { r: Lite; onClose: () => void }) {
  const { open } = useApp();
  return (
    <>
      <header><div><Stage s={r.status} /><h2><Name n={r.name} g={r.generic} /></h2><p className="muted">{r.company}</p></div><button type="button" className="x" onClick={onClose} aria-label="Close">×</button></header>
      <DrugBody r={r} set={open} onClose={onClose} />
    </>
  );
}
/** How far along the drug is, in words and in the phase colors. */
function Track({ s }: { s: string }) {
  const steps = [...STAGE].reverse(), now = steps.indexOf(s);
  return <ol className="phases" aria-label="Stage">{steps.map((x, i) => <li key={x} className={i <= now ? `s${STAGE.indexOf(x)}` : ""} aria-current={i === now ? "step" : undefined}><span>{x}</span></li>)}</ol>;
}
/** A drug on its own screen, reached from search. */
export function DrugPage({ id }: { id: string }) {
  const { rows, get } = useApp(), [k, set] = useState(() => rows.find((x) => x.id === id)!.key), r = get(k);
  return <article className="drug"><Trail steps={[[r.company.split(" / ")[0], `/company/${r.companySlug}/`], [r.area.title, `/company/${r.companySlug}/${r.area.id}/`]]} here={r.name} /><h1><Name n={r.name} g={r.generic} /></h1><DrugBody r={r} set={set} /></article>;
}
const and = (a: string[]) => a.length < 2 ? a[0] : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`;
const TAKEN: Record<string, string> = { Pill: ", taken as a pill", Injection: ", given by injection", IV: ", given by IV", "IV, then injection": ", given by IV, then injection" };
/** One plain answer across every disease; the exact schedule for each one is under Results. */
const taken = (rs: Lite[]) => { const w = [...new Set(rs.map((x) => x.how).filter((x) => x !== "Not stated"))]; return w.length < 2 ? <>{w[0] ?? "Not stated"}</> : w.includes("Injection") && w.includes("IV, then injection") ? <>Injection<small>Can start with IV in some diseases.</small></> : <>{w.join(" or ")}</>; };
const low = (s: string) => s.startsWith("Crohn") ? s : s.toLowerCase();
/** Keeps names like IL-23 on one line. */
const tight = (s: string) => s.replace(/-(?=\d)/g, "-\u2060");
/** The one line that separates it from its competitors, with the science behind a tap. */
const Apart = ({ a }: { a: NonNullable<Lite["apart"]> }) => <div className="apart"><p><b>Differentiator</b>{tight(a.line)}</p><details><summary>How it works</summary><p>{tight(a.how)}</p><p><b>Considerations:</b> {tight(a.limit)}</p><Cited><small>Sources: {a.from.map((c, i) => <span key={c.url}>{i > 0 && ", "}<Out href={c.url}>{c.name}</Out></span>)}</small></Cited></details></div>;
/** First thing on a drug page: what it is, who makes it and how far along it is. */
export function Glance({ rs, onClose }: { rs: Lite[]; onClose?: () => void }) {
  const r = rs[0], by = STAGE.map((s) => [s, rs.filter((x) => x.status === s)] as const).filter(([, x]) => x.length), lab = rs.find((x) => x.label)?.label;
  const ways = [...new Set(rs.map((x) => x.route ?? "Not stated"))];
  const next = rs.filter((x) => x.next?.when && x.next.ahead).sort((a, b) => a.next!.date!.localeCompare(b.next!.date!))[0], seen = rs.find((x) => x.result && x.result.src), said: Record<string, string> = { Marketed: "Approved for", Filed: "Filed with the FDA for", "Phase 3": "In phase 3 for", "Phase 2": "In phase 2 for" };
  return (
    <section className="glance" aria-label="Summary"><div className="bar"><h2>In brief</h2><Src /></div>{(r.made?.draft || r.apart?.draft) && <span className="tag">Draft for your review</span>}
      {r.made ? <p className="what">{r.made.type ?? r.modality} from {r.company} that {r.made.does}.</p> : <p className="what">{r.modality} from {r.company}{ways.length === 1 ? TAKEN[r.how] ?? "" : ""}. {by.slice(0, 1).map(([s, x]) => `${said[s]} ${and(x.map((o) => low(o.disease)))}.`)}</p>}
      {r.apart && <Apart a={r.apart} />}
      <dl className="facts">
        <div><dt>Type</dt><dd><Kind t={r.modality} /></dd></div>
        <div><dt>Made by</dt><dd><Link href={`/company/${r.companySlug}/`} onClick={onClose}>{r.company}</Link></dd></div>
        {r.revenue ? <div><dt>Share of sales</dt><dd><Share v={r.revenue} /></dd></div> : r.noRevenue && <div><dt>Share of sales</dt><dd>{r.noRevenue}</dd></div>}
        {r.patent && <div><dt>US patent ends</dt><dd><Ends v={r.patent} /></dd></div>}
        <div><dt>Stage</dt><dd>{by.map(([s, x]) => <span className="at" key={s}><Stage s={s} /> {and(x.map((o) => low(o.disease)))}</span>)}</dd></div>
        <div><dt>Target</dt><dd><Link href={`/mechanism/${r.mechSlug}/`} onClick={onClose}>{r.mechanism}</Link></dd></div>
        <div><dt>Taken as</dt><dd>{taken(rs)}</dd></div>
        {next && <div><dt>Next up</dt><dd>{next.next!.when}: <Out href={next.next!.url}>{next.next!.text}</Out> ({low(next.disease)})</dd></div>}
        {lab && <div><dt>Boxed warning</dt><dd>{rs.find((x) => x.label)!.boxed ? <><Warn />{rs.find((x) => x.label)!.boxed}</> : "None"}</dd></div>}
      </dl>
      <Cited><small>Sources: {lab ? <Out href={lab.url}>FDA label, {lab.date}</Out> : seen ? <Out href={seen.result!.trialUrl ?? seen.result!.src}>trial record</Out> : r.next ? <Out href={r.next.url}>trial record</Out> : "reviewed drug list"}</small></Cited>
    </section>
  );
}
/** How often it is given once treatment is under way; the full schedule is on the drug’s own page. */
const often = (r: Lite) => r.dosing ? r.dosing.split(/ after |, with /)[0].replace(/^Weekly/, "Once a week").replace(/ daily/g, " a day") : null;
/** Every other drug for the same disease. Never ordered by result. */
function Rivals({ r }: { r: Lite }) {
  const { rows, watch, open, versus } = useApp(), all = rows.filter((x) => x.ind === r.ind && x.id !== r.id), others = watch[r.ind] ?? [];
  const sold = all.filter((x) => x.status === "Marketed"), trial = all.filter((x) => x.status !== "Marketed"), alone = others.length > 0 && sold.every((x) => x.company === r.company), [tab, set] = useState<"sold" | "trial">(alone ? "trial" : "sold");
  const foot = (x: Lite) => x.key === r.key ? null : <><button type="button" className="pick" onClick={() => versus(r.key, x.key)}>Compare with {r.name}</button><button type="button" className="name" onClick={() => open(x.key)}>Open {x.name}</button></>;
  const rival = (x: Lite): Rival => { const n = r.same.includes(x.key) ? 0 : r.near.includes(x.key) ? 1 : 2; return { id: x.key, name: x.name, generic: x.generic, company: x.company, same: x.key !== r.key && x.company === r.company, stage: x.status === "Marketed" ? undefined : x.status, type: x.modality, kind: ["Same target", "Same pathway", "Works a different way"][n], rank: n, how: x.mechanism, often: often(x), taken: x.how === "Not stated" ? null : x.how, boxed: x.label ? x.boxed ? "Yes" : "No" : null, more: x.revenue ? [["Share of sales", `${x.revenue.share} of ${x.revenue.company}’s ${x.revenue.of}`]] : [], foot: foot(x) }; };
  const lanes: Lane[] = ["Filed", "Phase 3", "Phase 2", "Phase 1/2"].map((s) => ({ id: s, title: <Stage s={s} />, items: [
    ...trial.filter((x) => x.status === s).map((x) => ({ id: x.key, name: x.name, sub: x.company, type: x.modality, rival: rival(x), body: <><dl className="tall"><div><dt>How it works</dt><dd>{x.mechanism}</dd></div><div><dt>How it’s taken</dt><dd>{x.how}</dd></div><div><dt>Next date</dt><dd>{x.next?.ahead && x.next.when ? x.next.when : "None announced"}</dd></div></dl><div className="acts">{foot(x)}</div></> })),
    ...others.filter((x) => x.phase === s).map((x) => ({ id: x.name, name: x.name, sub: x.company, type: x.type, rival: { id: x.name, name: x.name, company: x.company, stage: s, type: x.type ?? null, kind: "Pipeline", rank: 2, how: null, often: null, taken: null, boxed: null, more: [["Trial ends", x.when]], foot: <Out href={x.url}>Trial record</Out> } satisfies Rival, body: <><dl className="tall"><div><dt>Trial ends</dt><dd>{x.when}</dd></div></dl><div className="acts"><Out href={x.url}>Trial record</Out></div></> }))] }));
  return (
    <Stack key={r.key} me={rival(r)}>
      <div className="tabs" role="group" aria-label="Which competitors">{([["sold", `On the market (${sold.length})`], ["trial", `Still in the pipeline (${trial.length + others.length})`]] as const).map(([t, l]) => <button type="button" key={t} aria-pressed={t === tab} onClick={() => set(t)}>{l}</button>)}</div>
      {alone && <p>Every approved drug tracked here is {r.company}’s own. Competitors from other companies are still in early trials.</p>}
      {tab === "sold" ? sold.length ? <Board me={rival(r)} list={sold.sort((a, b) => a.name.localeCompare(b.name)).map(rival)} /> : <p className="empty">None tracked.</p>
        : trial.length + others.length ? <Lanes lanes={lanes} cap={8} /> : <p className="empty">None tracked.</p>}
    </Stack>
  );
}
function DrugBody({ r, set, onClose }: { r: Lite; set: (k: string) => void; onClose?: () => void }) {
  const { rows, watch } = useApp(), others = rows.filter((x) => x.id === r.id), field = rows.filter((x) => x.ind === r.ind && x.id !== r.id).length + (watch[r.ind]?.length ?? 0);
  const which = others.length > 1 ? <div className="seg" role="group" aria-label="Disease">{others.map((o) => <button type="button" key={o.key} aria-pressed={o.key === r.key} onClick={() => set(o.key)}>{o.disease}</button>)}</div> : <p className="muted">{r.disease}</p>;
  const results = <>{which}
      <div key={r.key}>
        <Track s={r.status} />
        {r.result ? <><Result r={r} />{!r.result.points && <small>Each dot is 1 person in 100. Filled dots reached the trial’s goal.</small>}<Source r={r} /></> : <p className="empty">{r.pending ?? "No result reported yet."}</p>}
        {r.read.draft && r.read.brand.length > 0 && <p className="tag">Draft for your review</p>}
        <Reading r={r} start={r.read.brand.length ? "For the brand" : "For patients"} />
        <details className="more"><summary>How it’s taken for this disease</summary><dl className="facts">
          <div><dt>Taken as</dt><dd>{r.route ?? "Not stated"}{r.dosing && <small>{r.dosing}</small>}</dd></div>
        </dl></details>
        {r.label && <details className="more"><summary>Who can get it, and safety</summary><List items={r.population!.split(/[,;] (?=candidates|moderate|after|and age|also|generally|children)/).map((s) => s[0].toUpperCase() + s.slice(1))} /><List items={[`Boxed warning: ${r.boxed ?? "none"}`, `First US approval, any use: ${r.label.approved}`]} /><Cited><small><Out href={r.label.url}>FDA label, {r.label.date}</Out></small></Cited></details>}
        {r.next && <details className="more" open><summary>What’s next{r.next.when && `: ${r.next.when}`}</summary><small><Out href={r.next.url}>{r.next.text}</Out></small></details>}
        <footer><PickButton k={r.key} /><Link href={`/company/${r.companySlug}/`} onClick={onClose}>See all of {r.company}</Link></footer>
      </div></>;
  return (
    <>
      <Glance rs={others} onClose={onClose} />
      {onClose ? <details className="more rivs"><summary>Competitors in {low(r.disease)} ({field})</summary><Rivals key={r.key} r={r} /></details>
        : <Fold className="rivs" title="Competitors">{which}<Rivals key={r.key} r={r} /></Fold>}
      {!onClose && <Copies brand={r.name} />}
      {onClose ? <><h2 className="by">Results</h2>{results}</> : <Fold className="by" title="Results">{results}</Fold>}
    </>
  );
}
function Compare({ rs, onClose }: { rs: Lite[]; onClose: () => void }) {
  const head = rs.find((r) => rs.some((x) => x.ind === r.ind && x.name === r.result?.versus));
  const line = (t: string, f: (r: Lite) => React.ReactNode) => <tr key={t}><th scope="row">{t}</th>{rs.map((r) => <td key={r.key}>{f(r)}</td>)}</tr>;
  return (
    <>
      <header><h2>Side by side</h2><button type="button" className="x" onClick={onClose} aria-label="Close">×</button></header>
      <p className="caution"><b>Don’t rank the results.</b> Different trials, patients and timing.{head && ` One exception: ${head.name} was tested directly against ${head.result!.versus}.`} <Src /></p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Comparison"><table className="cmp"><thead><tr><td />{rs.map((r) => <th scope="col" key={r.key}><h3><Name n={r.name} g={r.generic} /></h3><small>{r.company}</small><small>{r.disease}</small></th>)}</tr></thead><tbody>
        {line("Stage", (r) => <Stage s={r.status} />)}
        {line("Target", (r) => <>{r.mechanism}<small>{r.pathway}</small></>)}
        {line("How it’s taken", (r) => <>{r.route ?? "Not stated"}{r.dosing && <small>{r.dosing}</small>}</>)}
        {line("Share of sales", (r) => r.revenue ? <Share v={r.revenue} /> : <span className="muted">{r.noRevenue ?? "Not on the market yet"}</span>)}
        {rs.some((r) => r.patent) && line("US patent ends", (r) => r.patent ? <Ends v={r.patent} /> : <span className="muted">{r.label ? "Not confirmed" : "Not on the market yet"}</span>)}
        {line("Who can get it", (r) => r.population ?? <span className="muted">Not approved for this use</span>)}
        {line("Boxed warning", (r) => r.label ? r.boxed ? <><Warn />{r.boxed}</> : "None" : <span className="muted">No label yet</span>)}
        {line("Main result, in its own trial", (r) => r.result ? <><Result r={r} /><Source r={r} /></> : <span className="muted">{r.pending ?? "Not yet reported"}</span>)}
        {line("What’s next", (r) => r.next ? <>{r.next.when && <b>{r.next.when}</b>}<small>{r.next.text}</small></> : <span className="muted">No pipeline milestone tracked</span>)}
      </tbody></table></div>
    </>
  );
}
export default function App({ rows, watch, children }: { rows: Lite[]; watch: Record<string, Watch[]>; children: React.ReactNode }) {
  const [cur, setCur] = useState<string | null>(null), [picked, setPicked] = useState<string[]>([]), [cmp, setCmp] = useState<string[]>([]), [cites, setCites] = useState(false);
  const get = (k: string) => rows.find((r) => r.key === k)!;
  const pick = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : p.length < MAX ? [...p, k] : p));
  return (
    <C.Provider value={{ rows, watch, get, open: setCur, picked, pick, versus: (a, b) => setCmp([a, b]), cites, setCites }}>
      {children}
      {picked.length > 0 && <div className="tray" role="region" aria-label="Drugs to compare"><div>{picked.map((k) => <button type="button" key={k} onClick={() => pick(k)} aria-label={`Remove ${get(k).name}`}>{get(k).name} <span aria-hidden="true">×</span></button>)}</div>
        <button type="button" className="go" disabled={picked.length < 2} onClick={() => setCmp(picked)}>{picked.length < 2 ? "Add another to compare" : `Compare ${picked.length}`}</button></div>}
      <Modal show={!!cur} onClose={() => setCur(null)} label={cur ? get(cur).name : "Drug"} className="drawer">{cur && <Drawer r={get(cur)} onClose={() => setCur(null)} />}</Modal>
      <Modal show={cmp.length > 0} onClose={() => setCmp([])} label="Compare drugs" className="sheet"><Compare rs={cmp.map(get)} onClose={() => setCmp([])} /></Modal>
    </C.Provider>
  );
}
