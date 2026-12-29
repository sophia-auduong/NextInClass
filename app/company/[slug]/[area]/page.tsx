import { generic } from "@/lib/generic";
import Link from "next/link";
import { Out, Stage } from "@/components/App";
import Fold from "@/components/Fold";
import Lanes, { type Item, type Lane } from "@/components/Lanes";
import Trail from "@/components/Trail";
import { COMPANIES, PULLED, type Pipe, type Product } from "@/lib/companies";
import { AREAS } from "@/lib/data";
type P = { params: Promise<{ slug: string; area: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => COMPANIES.flatMap((c) => c.areas.map((a) => ({ slug: c.slug, area: a.id })));
const get = async (p: P["params"]) => { const { slug, area } = await p, c = COMPANIES.find((x) => x.slug === slug)!; return { c, a: c.areas.find((x) => x.id === area)! }; };
export async function generateMetadata({ params }: P) { const { c, a } = await get(params); return { title: `${c.name}, ${a.title}` }; }
const uses = (u: string[]) => u.length > 3 ? `${u.slice(0, 2).join(", ")} and ${u.length - 2} more` : u.join(", ") || "Not stated";
const full = (x: Product | Pipe) => x.full ? "Full profile" : undefined;
const product = (p: Product): Item => ({ id: p.name, name: p.name, generic: p.generic, sub: full(p) ?? p.partner ?? undefined, body: <><dl className="tall">{!generic(p.name, p.generic) && p.generic && <div><dt>Medical name</dt><dd>{p.generic}</dd></div>}{p.partner && <div><dt>Partner</dt><dd>{p.partner.replace(/^with /, "")}</dd></div>}<div><dt>First US approval</dt><dd><Out href={p.url}>{p.approved ?? "See FDA source"}</Out></dd></div><div><dt>Share of company sales</dt><dd>{(p.revenue && `${p.revenue.share} of ${p.revenue.of}`) ?? (p.full ? "No figure found" : "Not checked yet")}</dd></div></dl><div className="acts"><Link href={p.href}>Open {p.name}</Link></div></> });
const pipe = (p: Pipe): Item => ({ id: p.name, name: p.name, generic: p.generic, sub: full(p) ?? (p.uses[0] || undefined), body: <><dl className="tall"><div><dt>Being tested for</dt><dd>{uses(p.uses)}</dd></div><div><dt>Next date</dt><dd><Out href={p.url}>{p.next ?? "Trial record"}</Out></dd></div></dl><div className="acts"><Link href={p.href}>Open {p.name}</Link></div></> });
const STAGES = ["Filed", "Phase 3", "Phase 2"] as const;
const byStage = (l: Pipe[]): Lane[] => STAGES.map((s) => ({ id: s, title: <Stage s={s} />, items: l.filter((p) => p.stage === s).map(pipe) }));
/** Step 3: one company's products and pipeline in one therapy area. Every name opens that drug. */
export default async function Page({ params }: P) {
  const { c, a } = await get(params), known = a.id === "immunology" && [...a.products, ...a.fresh, ...a.more].some((x) => x.full);
  return (
    <div className="tight">
      <Trail steps={[[c.name, `/company/${c.slug}/`]]} here={a.title} />
      <h1>{a.title} at {c.name}</h1>
      <nav className="areas" aria-label={`Other therapy areas at ${c.name}`}>{c.areas.map((x) => <Link key={x.id} href={`/company/${c.slug}/${x.id}/`} aria-current={x.id === a.id ? "page" : undefined}>{x.title}</Link>)}</nav>
      {known && <p className="learn">New to these diseases? Start with {AREAS.filter((x) => x.slug !== "ibd").map((x, i) => <span key={x.slug}>{i > 0 && (i === 2 ? " or " : ", ")}<Link href={`/area/${x.slug}/`}>{x.title.replace(/^[PU]/, (m) => m.toLowerCase())}</Link></span>)}.</p>}
      <Fold title="Products and pipeline"><p className="muted">Tap a drug to open it.</p>
        {a.products.length + a.fresh.length > 0 ? <Lanes cap={7} lanes={[{ id: "sold", title: <Stage s="Marketed" />, items: a.products.map(product) }, ...byStage(a.fresh)]} /> : <p className="empty">No products or new drugs found in this area.</p>}
        {a.more.length > 0 && <details className="more" open={a.products.length + a.fresh.length === 0}><summary>New trials of approved products ({a.more.length})</summary><Lanes cap={7} lanes={byStage(a.more)} /></details>}</Fold>
      <details className="more"><summary>What to know about these lists</summary><ul className="pts">
        <li>Pulled {PULLED} from FDA labels and ClinicalTrials.gov. Only drugs marked “Full profile” were checked by hand.</li>
        <li>Pipeline means active phase 2 and 3 trials the company runs itself. Partner-run trials can be missing.</li>
        <li>Most dates are when a trial finishes collecting its main result, not when a drug launches.</li>
        <li>An older or paused program can still show while its last trial wraps up.</li></ul></details>
    </div>
  );
}
