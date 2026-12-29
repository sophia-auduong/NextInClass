import { Cited, Out, Src } from "@/components/App";
import Explorer from "@/components/Explorer";
import { IND, MECHANISMS, REFRESHED } from "@/lib/data";
import { about } from "@/lib/lite";
type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => MECHANISMS.map(({ slug }) => ({ slug }));
const get = async (p: P["params"]) => { const { slug } = await p; return MECHANISMS.find((a) => a.slug === slug)!; };
export async function generateMetadata({ params }: P) { return { title: (await get(params)).title }; }
export default async function Page({ params }: P) {
  const m = await get(params), inds = [...new Set(m.rows.map((r) => r.ind))], x = about(m.title);
  return <><h1>{m.title}</h1>
    {x && <div className="target">{x.draft && <span className="tag">AI-written draft for your review</span>}<p>{x.text} <Src /></p><Cited><small>Sources: {x.from.map((c, i) => <span key={c.url}>{i > 0 && ", "}<Out href={c.url}>{c.source}</Out></span>)}</small></Cited></div>}
    <p className="lede">{((n) => `${n} tracked ${n === 1 ? "drug" : "drugs"}`)(new Set(m.rows.map((r) => r.drug.id)).size)}, in {inds.map((i) => IND[i].toLowerCase().replace("crohn", "Crohn")).join(", ")}.</p><Explorer keys={m.rows.map((r) => r.key)} today={REFRESHED} /></>;
}
