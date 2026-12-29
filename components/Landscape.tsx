"use client";
import Link from "next/link";
import { useState } from "react";
type Row = { name: string; slug: string; sold: Record<string, number>; fresh: Record<string, number> };
/** Companies down, therapy areas across. Deeper shade means more drugs; the number always shows. */
export default function Landscape({ rows, areas }: { rows: Row[]; areas: [string, string][] }) {
  const [by, set] = useState<"sold" | "fresh">("fresh");
  const deep = (n: number) => n >= 10 ? "d3" : n >= 4 ? "d2" : "d1";
  return (
    <>
      <div className="views" role="group" aria-label="View"><button type="button" aria-pressed={by === "fresh"} onClick={() => set("fresh")}>New drugs in testing</button><button type="button" aria-pressed={by === "sold"} onClick={() => set("sold")}>On the market now</button></div>
      <div className="scroll" tabIndex={0} role="region" aria-label="Companies by therapy area"><table className="map"><thead><tr><th scope="col">Company</th>{areas.map(([id, t]) => <th scope="col" key={id}>{t}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.slug}><th scope="row"><Link href={`/company/${r.slug}/`}>{r.name}</Link></th>{areas.map(([id, t]) => { const n = r[by][id] ?? 0; return <td key={id}>{n ? <Link className={deep(n)} data-area={t} href={`/company/${r.slug}/${id}/`} aria-label={`${r.name}, ${t}: ${n}`}>{n}</Link> : <span className="none">0</span>}</td>; })}</tr>)}</tbody></table></div>
    </>
  );
}
