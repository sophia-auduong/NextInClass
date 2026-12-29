"use client";
import Name from "@/components/Name";
import { Kind, Warn } from "@/components/Tags";
import Link from "next/link";
import { useState } from "react";
import { Chip, Out, PickButton, Reading, Result, Source, Src, Stage, useApp } from "@/components/App";
import type { Lite } from "@/lib/lite";

const STAGES = ["Marketed", "Filed", "Phase 3", "Phase 2"];
/** What each stage means, in plain words. */
const MEANS: Record<string, string> = { Marketed: "Approved and on sale", Filed: "Sent to the FDA for approval", "Phase 3": "Large trials, last step before filing", "Phase 2": "Smaller trials, does it work?" };
const ONE: Record<string, string> = { pso: "Psoriasis", uc: "Ulcerative colitis", cd: "Crohn’s disease", cf: "Cystic fibrosis" };
const uniq = (a: string[]) => [...new Set(a)];

export function Diseases({ inds, ind, set }: { inds: string[]; ind: string; set: (i: string) => void }) {
  return <div className="seg" role="group" aria-label="Disease">{inds.map((i) => <button type="button" key={i} aria-pressed={i === ind} onClick={() => set(i)}>{ONE[i]}</button>)}</div>;
}
function Crowding({ rows }: { rows: Lite[] }) {
  const mechs = uniq(rows.map((r) => r.mechanism)).map((m) => ({ m, rs: rows.filter((r) => r.mechanism === m) })).sort((a, b) => a.rs[0].pathway.localeCompare(b.rs[0].pathway) || b.rs.length - a.rs.length);
  let n = 0;
  return (
    <><ul className="key">{STAGES.filter((x) => rows.some((r) => r.status === x)).map((x) => <li key={x}><Stage s={x} />{MEANS[x]}</li>)}</ul>
    <div className="scroll" tabIndex={0} role="region" aria-label="Crowding by mechanism and phase">
      <table className="crowd">
        <thead><tr><th scope="col">Mechanism</th>{STAGES.map((s) => <th scope="col" key={s}><span className={`head s${STAGES.indexOf(s)}`}>{s}<b>{rows.filter((r) => r.status === s).length}</b></span><small>{MEANS[s]}</small></th>)}<th scope="col" className="num">Total</th></tr></thead>
        <tbody>{mechs.map(({ m, rs }) => <tr key={m}><th scope="row"><Link href={`/mechanism/${rs[0].mechSlug}/`}>{m}</Link><small>{rs[0].pathway}</small></th>{STAGES.map((s) => <td key={s} data-stage={s}>{rs.filter((r) => r.status === s).map((r) => <Chip key={r.key} k={r.key} i={n++} plain />)}</td>)}<td className="num">{rs.length}</td></tr>)}</tbody>
      </table>
    </div>
    </>
  );
}
const T0 = Date.UTC(2026, 9, 1), T1 = Date.UTC(2029, 11, 31), YEARS = [2027, 2028, 2029];
const pos = (d: string) => { const [y, m, day] = d.split("-").map(Number); return ((Date.UTC(y, m - 1, day || 15) - T0) / (T1 - T0)) * 100; };
export function Timeline({ rows, today, showInd }: { rows: Lite[]; today: string; showInd?: boolean }) {
  const { open } = useApp(), all = rows.filter((r) => r.next);
  const on = (r: Lite) => !!r.next!.date && pos(r.next!.date) >= pos(today) - 1 && pos(r.next!.date) <= 100;
  const dated = all.filter(on).sort((a, b) => a.next!.date!.localeCompare(b.next!.date!)), rest = all.filter((r) => !on(r));
  if (!all.length) return <p className="empty">No pipeline drugs match.</p>;
  return (
    <>
      {dated.length > 0 && <div className="tl">
        <div className="legend"><span><i className="mark reg" />FDA or company milestone</span><span><i className="mark" />Trial completion date (results come later)</span></div>
        <div className="axis" aria-hidden="true"><div>{YEARS.map((y) => <span key={y} style={{ left: `${pos(`${y}-01-01`)}%` }}>{y}</span>)}</div></div>
        <ol>{dated.map((r) => {
          const c = r.next!, p = pos(c.date!);
          return <li key={r.key}><button type="button" className="ev" onClick={() => open(r.key)} aria-label={`${r.name}, ${r.disease}: ${c.text}, ${c.when}`}>
            <span className="who"><Name n={r.name} g={r.generic} />{showInd ? <small>{r.disease}</small> : <Stage s={r.status} />}</span>
            <span className="track"><i className="now" style={{ left: `${pos(today)}%` }} />{YEARS.map((y) => <i key={y} className="grid" style={{ left: `${pos(`${y}-01-01`)}%` }} />)}<i className="run" style={{ left: `${pos(today)}%`, width: `${Math.max(0, p - pos(today))}%` }} /><span className={`pt ${p > 55 ? "left" : ""}`} style={{ left: `${p}%` }}><i className={`mark ${c.kind === "trial" ? "" : "reg"}`} /><b>{c.when}</b><span className="tip">{c.text}</span></span></span>
          </button></li>;
        })}</ol>
      </div>}
      {rest.length > 0 && <div className="undated"><h3>No upcoming date</h3><ul>{rest.map((r) => <li key={r.key}><Chip k={r.key} />{showInd && <small>{r.disease}</small>} <Out href={r.next!.url}>{r.next!.text}</Out>{r.next!.date ? ` (${r.next!.when})` : ""}</li>)}</ul></div>}
    </>
  );
}
export function ReadCard({ r, showInd }: { r: Lite; showInd?: boolean }) {
  const { open } = useApp();
  return (
    <article className="card">
      <header><div><h3><button type="button" className="name" onClick={() => open(r.key)}><Name n={r.name} g={r.generic} /></button></h3><small>{r.company}, {r.mechanism}{showInd ? `, ${r.disease}` : ""}</small></div><Stage s={r.status} /></header>
      {r.result ? <><Result r={r} /><Source r={r} /></> : <p className="wait">{r.next?.when ? <><b>{r.next.when}</b>{r.next.text}</> : "No date announced"}</p>}
      <Reading r={r} />
    </article>
  );
}
function Reads({ rows }: { rows: Lite[] }) {
  const pipe = rows.filter((r) => r.status !== "Marketed"), got = pipe.filter((r) => r.result), wait = pipe.filter((r) => !r.result), [tab, set] = useState<"got" | "wait">("got");
  const cur = tab === "got" && got.length ? got : tab === "wait" && wait.length ? wait : got.length ? got : wait;
  if (!pipe.length) return <p className="empty">No pipeline drugs match.</p>;
  return (
    <>
      <div className="seg" role="group" aria-label="Pipeline drugs"><button type="button" aria-pressed={cur === got} disabled={!got.length} onClick={() => set("got")}>Results in ({got.length})</button><button type="button" aria-pressed={cur === wait} disabled={!wait.length} onClick={() => set("wait")}>Still waiting ({wait.length})</button></div>
      {pipe[0].read.draft && pipe[0].read.brand.length > 0 && <p className="tag">Draft for your review</p>}
      <div className="cards" key={tab}>{cur.map((r) => <ReadCard key={r.key} r={r} />)}</div>
    </>
  );
}
export function Landscape({ rows, showInd }: { rows: Lite[]; showInd?: boolean }) {
  const { open } = useApp();
  const sorted = [...rows].sort((a, b) => STAGES.indexOf(a.status) - STAGES.indexOf(b.status) || a.mechanism.localeCompare(b.mechanism) || a.name.localeCompare(b.name));
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label="Drug landscape">
      <table className="land">
        <thead><tr><th scope="col">Drug</th><th scope="col">Stage</th><th scope="col">Target</th><th scope="col">How it’s taken</th><th scope="col">Main result</th><th scope="col">Boxed warning</th></tr></thead>
        <tbody>{sorted.map((r) => (
          <tr key={r.key}>
            <th scope="row"><button type="button" className="name" onClick={() => open(r.key)}><Name n={r.name} g={r.generic} /></button><small>{r.company}</small>{showInd && <small>{r.disease}</small>}<PickButton k={r.key} /></th>
            <td><Stage s={r.status} /></td><td>{r.mechanism}<small><Kind t={r.modality} /></small></td>
            <td>{r.route ?? <span className="muted">Not stated</span>}{r.dosing && <small>{r.dosing}</small>}</td>
            <td className="eff">{r.result ? <><div className="nums">{r.result.points ? <><b>{r.result.drug} points</b> {r.result.tie ? "apart from" : "more than on"} {r.result.versus}</> : <><b>{r.result.drug}%</b> vs {r.result.other}% on {r.result.versus}</>}</div><Source r={r} /></> : <span className="muted">Not yet reported</span>}</td>
            <td>{r.label ? (r.boxed ? <Warn /> : "No") : <span className="muted">No label yet</span>}</td>
          </tr>))}</tbody>
      </table>
    </div>
  );
}
const VIEWS = ["How crowded?", "What’s coming", "What results mean", "Compare drugs"];
export default function Explorer({ keys, today }: { keys: string[]; today: string }) {
  const { get } = useApp(), all = keys.map(get), inds = uniq(all.map((r) => r.ind));
  const [ind, setInd] = useState(inds[0]), [stages, setStages] = useState<string[]>([]), [how, setHow] = useState(""), [co, setCo] = useState(""), [view, setView] = useState(VIEWS[0]);
  const base = all.filter((r) => r.ind === ind);
  const rows = base.filter((r) => (!stages.length || stages.includes(r.status)) && (!how || r.how === how) && (!co || r.company === co));
  const clear = () => { setStages([]); setHow(""); setCo(""); }, dirty = stages.length > 0 || !!how || !!co;
  const sel = (label: string, v: string, set: (s: string) => void, opts: string[], any: string) => <label className="sel"><span>{label}</span><select value={v} onChange={(e) => set(e.target.value)}><option value="">{any}</option>{opts.sort().map((o) => <option key={o}>{o}</option>)}</select></label>;
  return (
    <>
      <div className="filters">
        {inds.length > 1 && <Diseases inds={inds} ind={ind} set={(i) => { setInd(i as Lite["ind"]); clear(); }} />}
        <div className="toggles" role="group" aria-label="Show only this stage"><span>Show only</span>{STAGES.filter((s) => base.some((r) => r.status === s)).map((s) => <button type="button" key={s} aria-pressed={stages.includes(s)} onClick={() => setStages((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]))}><i className={`s${STAGES.indexOf(s)}`} aria-hidden="true" />{s} ({base.filter((r) => r.status === s).length})</button>)}</div>
        {sel("How it’s taken", how, setHow, uniq(base.map((r) => r.how)), "Any route")}{sel("Company", co, setCo, uniq(base.map((r) => r.company)), "All companies")}
        <p role="status">{rows.length === base.length ? `${base.length} drugs` : `${rows.length} of ${base.length} drugs`}{dirty && <button type="button" className="clear" onClick={clear}>Clear</button>}</p>
      </div>
      <div className="views" role="group" aria-label="View">{VIEWS.map((v) => <button type="button" key={v} aria-pressed={v === view} onClick={() => setView(v)}>{v}</button>)}</div>
      {!rows.length ? <p className="empty">No drug matches all of these filters. <button type="button" className="clear" onClick={clear}>Clear filters</button></p> : <section className="view" key={ind + view} aria-label={view}>
        {view === VIEWS[0] && <><p className="muted">Tap any drug for details. <Out href="https://www.fda.gov/patients/drug-development-process/step-3-clinical-research">What trial phases mean, from the FDA</Out></p><Crowding rows={rows} /></>}
        {view === VIEWS[1] && <Timeline rows={rows} today={today} />}
        {view === VIEWS[2] && <><p className="muted">Each dot is 1 person in 100. Filled dots reached the trial’s goal. <Src /></p><Reads rows={rows} /></>}
        {view === VIEWS[3] && <><p className="muted"><b>Don’t rank these results:</b> different trials, patients and timing. <Src /></p><Landscape rows={rows} /></>}
      </section>}
    </>
  );
}
