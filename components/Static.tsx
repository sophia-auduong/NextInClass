import { SCOPE } from "@/lib/data";
export function Scope({ slug: s }: { slug: string }) {
  const c = SCOPE[s], ul = (t: string, x: string[]) => <div><h4>{t}</h4><ul className="pts">{x.map((i) => <li key={i}>{i}</li>)}</ul></div>;
  return <details className="scope"><summary>What’s on this list, and what isn’t</summary><div>{ul("Included", c.in)}{ul("Left out", c.out)}</div></details>;
}
