"use client";
import Link from "next/link";
import { Cited, Out } from "@/components/App";
import Fold from "@/components/Fold";
import made from "@/data/generated/biosimilars.json";

/** One FDA-approved biosimilar: name, medical name, company, approval month, and 1 if it has a label we can look up. */
type Copy = { n: string; g: string; c: string; a: string; l: number };
const LIST = new Map(Object.entries(made.list as Record<string, Copy[]>).map(([k, v]) => [k.toLowerCase(), v]));
export const copiesOf = (brand: string) => LIST.get(brand.toLowerCase()) ?? [];
const when = (d: string) => new Date(`${d}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const FEW = 6;
const Items = ({ l }: { l: Copy[] }) => <dl className="facts news">{l.map((x) => <div key={x.n}><dt>{when(x.a)}</dt><dd>{x.l ? <Link href={`/explore/?${new URLSearchParams({ q: x.n.split(" and ")[0], as: "drug" })}`}>{x.n}</Link> : x.n} <span className="gen">({x.g})</span><small>{x.c || "Company not listed yet"}</small></dd></div>)}</dl>;
/** Who copies an older biologic. Shows nothing for a brand without an FDA-approved biosimilar. */
export default function Copies({ brand }: { brand: string }) {
  const l = copiesOf(brand);
  if (!l.length) return null;
  return <Fold id="biosimilars" title="Biosimilars">
    <p>The FDA has approved {l.length === 1 ? "1 biosimilar" : `${l.length} biosimilars`} of {brand}. A biosimilar is a highly similar version from another company.</p>
    <p className="muted">Approved doesn’t always mean on sale. Patents and settlements can delay a launch.</p>
    <Items l={l.slice(0, FEW)} />{l.length > FEW && <details className="more"><summary>See {l.length - FEW} more</summary><Items l={l.slice(FEW)} /></details>}
    <Cited><small>Source: <Out href={made.url}>FDA biosimilar list, {new Date(`${made.asOf}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}</Out></small></Cited></Fold>;
}
