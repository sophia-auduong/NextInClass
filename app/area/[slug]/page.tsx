import Explorer from "@/components/Explorer";
import Brief, { Depth, Overview } from "@/components/Brief";
import Fold from "@/components/Fold";
import { Scope } from "@/components/Static";
import { AREAS, REFRESHED, SIGNED_OFF } from "@/lib/data";
import { explain, summary } from "@/lib/lite";
type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => AREAS.map(({ slug }) => ({ slug }));
const get = async (p: P["params"]) => { const { slug } = await p; return AREAS.find((a) => a.slug === slug)!; };
export async function generateMetadata({ params }: P) { return { title: (await get(params)).title }; }
export default async function Page({ params }: P) {
  const a = await get(params), n = new Set(a.rows.map((r) => r.drug.id)).size, notes = a.notes ?? a.slug, d = explain([...new Set(a.rows.map((r) => r.ind))]), s = summary(notes);
  const ok = new Set(a.rows.filter((r) => r.status === "Marketed").map((r) => r.drug.id)).size;
  return (
    <>
      <h1>{a.title}</h1>
      {d && <Overview d={d} />}
      <nav className="jump" aria-label="On this page">{d && <><a href="#burden">Burden</a><a href="#severity">Severity</a></>}<a href="#treatments">Treatments</a>{s && <a href="#interview">For your interview</a>}</nav>
      {d && <Depth d={d} />}
      <Fold id="treatments" title="Treatments today, and what’s next">
        <p className="muted">{ok} approved {ok === 1 ? "drug" : "drugs"} and {n - ok} more on the way.</p>
        {!SIGNED_OFF[notes] && <p className="draft"><b>Draft.</b> These {n} drugs are a working list that hasn’t been signed off yet.</p>}
        <Scope slug={notes} /><Explorer keys={a.rows.map((r) => r.key)} today={REFRESHED} /></Fold>
      <Brief s={s} />
    </>
  );
}
