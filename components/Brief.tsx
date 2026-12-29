"use client";
import { useState } from "react";
import { Cited, Go, Out, Src } from "@/components/App";
import Fold from "@/components/Fold";
import type { Count, Disease, Explain, Fact, Summary } from "@/lib/lite";
const Cite = ({ f }: { f: { source: string; url: string } }) => <Cited><small><Out href={f.url}>{f.source}</Out></small></Cited>;
const Say = ({ f }: { f: Fact }) => <>{f.text}<Cite f={f} /></>;
const Stat = ({ t, c }: { t: string; c: Count | null }) => <div><dt>{t}</dt><dd>{c ? <><b>{c.text}</b>{c.who}<Cite f={c} /></> : <>No reliable count found</>}</dd></div>;

/** First thing on a disease page: what it is, how many people have it, and whether that is growing. */
export function Overview({ d }: { d: Explain }) {
  const many = d.list.length > 1;
  return (
    <section className="glance" aria-label="Summary">
      <div className="bar"><h2>In brief</h2><Src /></div>
      {d.list.map((x) => <div className="one" key={x.ind}>{many && <h3>{x.name}</h3>}
        {x.rare && <p className="tag">Rare disease<Cite f={d.rule} /></p>}
        <p className="what"><Say f={x.what} /></p>
        <dl className="big">
          <Stat t="US patients" c={x.us} />
          <div><dt>Is it growing?</dt><dd><b className="trend"><Go dir={x.trend.dir} />{x.trend.label}</b><Say f={x.trend} /></dd></div>
        </dl></div>)}
      {d.draft && <p className="tag">AI-written draft for your review</p>}
    </section>
  );
}
/** Then the burden, and how severity changes the treatment. */
export function Depth({ d }: { d: Explain }) {
  const many = d.list.length > 1, h = (x: Disease) => many && <h3>{x.name}</h3>;
  return (
    <>
      <Fold id="burden" title="What it does to people">
        <div className="cols">{d.list.map((x) => <div key={x.ind}>{h(x)}<ul className="pts">{x.burden.map((f) => <li key={f.text}><Say f={f} /></li>)}</ul></div>)}</div><Src /></Fold>
      <Fold id="severity" title="Severity and usual treatment">
        {d.list.map((x) => <div className="sev" key={x.ind}>{h(x)}<ol className="steps">{x.levels.map((l, i) => <li key={l.name}><h4 className={`l${i}`}>{l.name}</h4><p><Say f={l.means} /></p><p className="treat"><span>Usual treatment</span><Say f={l.treat} /></p></li>)}</ol></div>)}</Fold>
    </>
  );
}
/** Short tabbed interview notes. Sources stay hidden until asked for. */
export default function Brief({ s }: { s: Summary | null }) {
  const [tab, set] = useState(0);
  if (!s) return null;
  return (
    <Fold id="interview" title="For your interview"><div className="summary">
      <div className="bar"><div className="tabs" role="group" aria-label="Topic">{s.sections.map((x, i) => <button type="button" key={x.title} aria-pressed={i === tab} onClick={() => set(i)}>{x.title}</button>)}</div><Src /></div>
      <div className="panel" key={tab}><ul className="pts">{s.sections[tab].items.map((i) => <li key={i.text}>{i.text}<Cited><small>{i.cites.map((c, k) => <span key={k}>{c.url ? <Out href={c.url}>{c.label}</Out> : c.label}</span>)}</small></Cited></li>)}</ul></div>
      {s.draft && <p className="tag">AI-written draft for your review</p>}
    </div></Fold>
  );
}
