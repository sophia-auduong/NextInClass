"use client";
import Name from "@/components/Name";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Stage } from "@/components/App";
import { Kind, Warn } from "@/components/Tags";

/** One drug on a competitor board. An empty fact means the source didn't say. `stage` is set for drugs not on the market yet. */
export type Rival = { id: string; name: string; generic?: string | null; company: string; same?: boolean; copies?: number; stage?: string; type: string | null; kind: string; rank: number; how: string | null; often: string | null; taken: string | null; boxed: string | null; more: [string, React.ReactNode][]; foot: React.ReactNode };
type Ctx = { me: string; has: (id: string) => boolean; add: (r: Rival, before?: string) => void; lift: (r: Rival | null) => void };
const Stacked = createContext<Ctx | null>(null);
export const useStack = () => useContext(Stacked);

export const eq = (a: string | null, b: string | null) => a?.toLowerCase() === b?.toLowerCase();
/** A drug's facts. Bold marks what differs from `vs`; `note` spells out the other drug's answer. */
export function Facts({ r, vs, full, note }: { r: Rival; vs?: Rival | null; full?: boolean; note?: boolean }) {
  const fact = (label: string, v: string | null, mine: string | null | undefined, none: string) => { const off = !!v && !!mine && !eq(v, mine); return <div><dt>{label}</dt><dd>{label === "Boxed warning" && v === "Yes" ? <Warn /> : off ? <b>{v}</b> : v ?? none}{off && note && <small>{vs!.name}: {mine}</small>}</dd></div>; };
  return <dl className="tall">{full && <><div><dt>Company</dt><dd>{r.company}</dd></div><div><dt>Drug type</dt><dd><Kind t={r.type ?? "Type not listed"} /></dd></div></>}
    {fact("How it works", r.how, vs?.how, "Not listed")}{fact("How often", r.often, vs?.often, r.stage ? "Not set yet" : "Varies, see the label")}{fact("How it’s taken", r.taken, vs?.taken, "Not listed")}{fact("Boxed warning", r.boxed, vs?.boxed, r.stage ? "No label yet" : "No label found")}
    {r.stage && full && <div><dt>Stage</dt><dd><Stage s={r.stage} /></dd></div>}{r.more.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
/** "This drug" on top, with any rivals the reader drags (or taps) in stacked underneath, facts lined up. */
export default function Stack({ me, children }: { me: Rival; children: React.ReactNode }) {
  const [list, set] = useState<Rival[]>([]), [drag, show] = useState<Rival | null>(null), held = useRef<Rival | null>(null), [over, setOver] = useState<string | null>(null), [seen, setSeen] = useState(true), [said, say] = useState(""), zone = useRef<HTMLDivElement>(null);
  useEffect(() => { const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: "-90px 0px 0px" }); o.observe(zone.current!); return () => o.disconnect(); }, []);
  const add = (r: Rival, before?: string) => { if (r.id === before) return; set((l) => { const rest = l.filter((x) => x.id !== r.id), at = rest.findIndex((x) => x.id === before); return at < 0 ? [...rest, r] : [...rest.slice(0, at), r, ...rest.slice(at)]; }); say(`${r.name} is stacked under ${me.name}.`); };
  // The ref is set at once so even a very quick drop counts. The visuals wait a tick, because changing the page as a drag starts can cancel it.
  const lift = (r: Rival | null) => { held.current = r; setTimeout(() => show(held.current)); if (!r) setOver(null); };
  const allow = (id: string) => (e: React.DragEvent) => { if (held.current) { e.preventDefault(); e.stopPropagation(); setOver(id); } };
  const drop = (id: string, before?: string) => ({ onDragEnter: allow(id), onDragOver: allow(id), onDrop: (e: React.DragEvent) => { if (held.current) { e.preventDefault(); e.stopPropagation(); add(held.current, before); lift(null); } } });
  const n = `${list.length} drug${list.length === 1 ? "" : "s"}`;
  return (
    <Stacked value={{ me: me.name, has: (id) => list.some((x) => x.id === id), add, lift }}>
      <div ref={zone} className={`mine${drag ? " ready" : ""}`} {...drop("zone")} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}>
        <div className="row"><h3><Name n={me.name} g={me.generic} /> <span className="muted">This drug</span></h3><Facts r={me} full /></div>
        {list.map((r) => <div className={`row on${over === r.id && drag?.id !== r.id ? " over" : ""}`} key={r.id} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", r.name); e.dataTransfer.effectAllowed = "move"; lift(r); }} onDragEnd={() => lift(null)} {...drop(r.id, r.id)}>
          <h3><Name n={r.name} g={r.generic} />{r.same && <span className="muted">Same company</span>}<button type="button" className="clear" onClick={() => { set(list.filter((x) => x.id !== r.id)); say(`${r.name} is back with the other competitors.`); }}>Remove<span className="sr"> {r.name}</span></button></h3>
          <Facts r={r} vs={me} full /><div className="acts">{r.foot}</div></div>)}
        <div className={`slot-in${over === "zone" ? " over" : ""}`}>{drag ? `Drop ${drag.name} here` : list.length ? "Drag in another, or drag to reorder" : `Drag a competitor here to stack it under ${me.name}, or tap its + button`}</div>
        {list.length > 1 && <button type="button" className="clear" onClick={() => { set([]); say("The stack is empty."); }}>Clear all {list.length}</button>}
      </div>
      <p className="sr" role="status">{said}</p>
      {children}
      {!seen && (drag || list.length > 0) && <div className={`dock${drag ? " ready" : ""}${over === "dock" ? " over" : ""}`} {...drop("dock")} onDragLeave={() => setOver(null)}>{drag ? `Drop here to stack ${drag.name} under ${me.name}` : <>{n} stacked under {me.name} <button type="button" className="pick" onClick={() => zone.current?.scrollIntoView({ block: "start" })}>See them together</button></>}</div>}
    </Stacked>
  );
}
