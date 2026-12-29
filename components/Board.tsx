"use client";
import { useState } from "react";
import Lanes, { type Lane } from "@/components/Lanes";
import { Facts, eq, type Rival } from "@/components/Stack";
import { Warn } from "@/components/Tags";

const VIEWS = [["kind", "How it works"], ["type", "Drug type"], ["often", "How often"], ["taken", "How it’s taken"], ["boxed", "Boxed warning"]] as const;
type View = (typeof VIEWS)[number][0];
/** Roughly how many days between doses, so columns run from least to most often. */
export function gap(s: string) {
  const u = { day: 1, week: 7, month: 30, year: 365 } as Record<string, number>, e = s.match(/every (\d+)(?: (?:or|to) \d+)? (day|week|month|year|hour)/i), o = s.match(/(once|twice|\d+ times) a (day|week|month|year)/i);
  if (/single dose/i.test(s)) return 9999;
  if (e) return e[2].toLowerCase() === "hour" ? +e[1] / 24 : +e[1] * u[e[2].toLowerCase()];
  if (o) return u[o[2].toLowerCase()] / (/once/i.test(o[1]) ? 1 : /twice/i.test(o[1]) ? 2 : parseInt(o[1]));
  return /month/i.test(s) ? 30 : /cycle/i.test(s) ? 21 : /as needed/i.test(s) ? 0.01 : 0.5;
}
export default function Board({ me, list }: { me: Rival; list: Rival[] }) {
  const [view, set] = useState<View>("kind");
  const word: Record<View, string> = { kind: "Not listed", type: "Type not listed", often: "Varies or not clear", taken: "Not listed", boxed: "No label found" };
  const of = (r: Rival) => (view === "kind" ? r.kind : r[view]) ?? word[view], by = new Map<string, Rival[]>(); list.forEach((r) => by.set(of(r), [...(by.get(of(r)) ?? []), r]));
  const order = [...by].sort(([a, x], [b, y]) => +(a === word[view]) - +(b === word[view]) || (view === "kind" ? x[0].rank - y[0].rank || +(a === "Other") - +(b === "Other") || y.length - x.length : view === "often" ? gap(b) - gap(a) : y.length - x.length) || a.localeCompare(b));
  const mine = me[view];
  const lanes: Lane[] = order.map(([t, l]) => ({ id: view + t, title: view === "boxed" && t === "Yes" ? <Warn t="Has one" /> : view === "boxed" && t === "No" ? "None" : t, tone: view === "kind" ? (/^Same target/.test(t) ? "close" : t === "Same pathway" ? "near" : undefined) : view === "boxed" && t === "Yes" ? "alert" : mine && eq(mine, t) ? "close" : undefined, note: view !== "kind" && mine && eq(mine, t) ? `Same as ${me.name}` : undefined, items: l.map((r) => ({ id: r.id, name: r.name, generic: r.generic, type: r.type, sub: `${r.company}${r.same ? ", same company" : ""}${r.copies ? `, plus ${r.copies} biosimilar${r.copies > 1 ? "s" : ""}` : ""}`, rival: r, body: <><Facts r={r} vs={me} note /><div className="acts">{r.foot}</div></> })) }));
  return (
    <>
      <div className="group"><span id="by">Group competitors by</span><div className="seg" role="group" aria-labelledby="by">{VIEWS.map(([v, t]) => <button type="button" key={v} aria-pressed={v === view} onClick={() => set(v)}>{t}</button>)}</div></div>
      <p className="muted">Tap a drug to open it. <b>Bold</b> means different from {me.name}.</p>
      <Lanes key={view} lanes={lanes} />
    </>
  );
}
