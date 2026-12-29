"use client";
import Name from "@/components/Name";
import { useId, useState } from "react";
import { useStack, type Rival } from "@/components/Stack";
import { Kind } from "@/components/Tags";

/** A card shows its name and one line; tapping it opens the rest downward. */
export type Item = { id: string; name: string; generic?: string | null; sub?: string; type?: string | null; body: React.ReactNode; rival?: Rival };
export type Lane = { id: string; title: React.ReactNode; note?: string; tone?: string; items: Item[] };

export function Cards({ items, cap = 6, flat, group }: { items: Item[]; cap?: number; flat?: boolean; group?: string }) {
  const [all, set] = useState(false), id = useId(), st = useStack(), shown = all ? items : items.slice(0, cap);
  return (
    <>
      <div className={flat ? "cards flat" : "cards"}>{shown.map((x) => { const r = st && x.rival, card = <details className="dcard" key={x.id} name={group ?? id}><summary><span><b><Name n={x.name} g={x.generic} /></b>{x.sub && <small>{x.sub}</small>}{x.type !== undefined && <Kind t={x.type ?? "Type not listed"} />}</span></summary><div className="in">{x.body}</div></details>;
        return !r ? card : <div className="grab" key={x.id} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", r.name); e.dataTransfer.effectAllowed = "move"; st.lift(r); }} onDragEnd={() => st.lift(null)}>{card}<button type="button" className="plus" title={`Stack under ${st.me}`} aria-label={`Stack ${r.name} under ${st.me}`} onClick={() => st.add(r)}>+</button></div>; })}</div>
      {items.length > cap && <button type="button" className="clear" onClick={() => set(!all)}>{all ? "Show fewer" : `Show ${items.length - cap} more`}</button>}
    </>
  );
}
/** Columns of cards, read top to bottom. */
export default function Lanes({ lanes, cap = 6, max = 8 }: { lanes: Lane[]; cap?: number; max?: number }) {
  const [all, set] = useState(false), id = useId(), st = useStack(), full = lanes.map((l) => ({ ...l, items: l.items.filter((x) => !(x.rival && st?.has(x.rival.id))) })).filter((l) => l.items.length);
  return (
    <>
      <div className="lanes">{(all ? full : full.slice(0, max)).map((l) => <section className={`lane ${l.tone ?? ""}`} key={l.id}><h3>{l.title} <span className="muted">({l.items.length})</span></h3>{l.note && <small className="note">{l.note}</small>}<Cards items={l.items} cap={cap} group={id} /></section>)}</div>
      {full.length > max && <button type="button" className="clear" onClick={() => set(!all)}>{all ? "Show fewer groups" : `Show ${full.length - max} more groups`}</button>}
    </>
  );
}
