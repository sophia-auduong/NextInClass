import Name from "@/components/Name";
import Link from "next/link";
import { Cited, Go, Out, Src } from "@/components/App";
import Fold from "@/components/Fold";
import { COMPANIES, HAS_USES, PULLED, SINCE, type Area } from "@/lib/companies";
import { fmt } from "@/lib/data";
type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => COMPANIES.map(({ slug }) => ({ slug }));
const get = async (p: P["params"]) => { const { slug } = await p; return COMPANIES.find((a) => a.slug === slug)!; };
export async function generateMetadata({ params }: P) { return { title: (await get(params)).name }; }
const s = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** The area or areas holding the most of something. Says so when nothing stands out. */
function most(areas: Area[], n: (a: Area) => number, all: number, one: string) {
  const top = Math.max(...areas.map(n)), at = areas.filter((a) => a.id !== "other" && n(a) === top);
  return !all || !top ? null : !at.length || at.length > 2 ? "No single area stands out" : `${at.map((a) => a.title).join(" / ")}: ${top} of ${s(all, one)}${at.length > 1 ? " each" : ""}`;
}
const STAGES = [["Filed", "s1"], ["Phase 3", "s2"], ["Phase 2", "s3"]] as const;
const SHOW = 8;
/** Every area as a plain list: one row per stage, closest to patients first. Tap a row to see the drugs. */
function Stages({ c }: { c: (typeof COMPANIES)[number] }) {
  return <div className="sits">{c.areas.map((a) => { const to = `/company/${c.slug}/${a.id}/`, rows = [["On the market", "s0", a.products], ...STAGES.map(([x, k]) => [x, k, a.fresh.filter((p) => p.stage === x)] as const)] as const; return (
    <article className="sit" key={a.id}><h3><Link href={to}>{a.title}<Go /></Link></h3>
      {rows.filter(([x, , l]) => x !== "Filed" || l.length).map(([x, k, l]) => { const head = <><i className={`dot ${k}`} aria-hidden="true" /><span>{x}</span><b>{l.length ? s(l.length, "drug") : "None"}</b></>; return l.length ? <details key={x}><summary>{head}</summary><ul>{l.slice(0, SHOW).map((d) => <li key={d.name}><Link href={d.href}><Name n={d.name} g={d.generic} /></Link></li>)}{l.length > SHOW && <li><Link href={to}>See all {l.length}</Link></li>}</ul></details> : <div className="nil" key={x}>{head}</div>; })}
      {a.more.length > 0 && !a.fresh.length && !a.products.length && <small>{s(a.more.length, "approved product")} in new trials</small>}</article>); })}</div>;
}
const topOf = (c: (typeof COMPANIES)[number]) => c.sellers.some((x) => !x.revenue.world) ? "Top US sellers" : "Top sellers worldwide";
/** Arrow plus number. The direction is also there in words for screen readers. */
const Move = ({ n }: { n: number | null }) => {
  if (n === null) return <span className="muted">Not listed</span>;
  const dir = n > 0 ? "up" : n < 0 ? "down" : "flat";
  return <span className={`move ${dir}`}><Go dir={dir} />{n === 0 ? "Flat" : n >= 200 ? "More than tripled" : <><span className="sr">{dir === "up" ? "Up " : "Down "}</span>{Math.abs(n)}%</>}</span>;
};
const TOP = 10, NOW = +PULLED.slice(0, 4), SOON = NOW + 4, SINCE_TEXT = fmt(SINCE);
type C = (typeof COMPANIES)[number];
/** The top sellers losing US protection within about four years, and how much of the money that is. */
function cliff(c: C) {
  const top = c.sellers.slice(0, TOP), dated = top.filter((x) => x.patent && !x.patent.range), hit = dated.filter((x) => x.patent!.year && x.patent!.year >= NOW && x.patent!.year <= SOON), pct = Math.round(hit.reduce((n, x) => n + x.revenue.pct, 0));
  const spread = top.filter((x) => x.patent?.range && +x.patent.short.slice(0, 4) <= SOON).map((x) => `${x.name} (${x.patent!.short})`).join(", ");
  const all = dated.length === top.length, same = hit.every((x) => x.revenue.of === hit[0].revenue.of);
  return { hit: hit.length, main: hit.length ? `${hit.slice(0, 4).map((x) => `${x.name} (${x.patent!.year})`).join(", ")}${hit.length > 4 ? ` and ${hit.length - 4} more` : ""}` : spread ? "No clear date yet" : dated.length * 2 > top.length ? `None found before ${SOON + 1}` : "Not enough dates confirmed yet",
    more: [hit.length > 0 && same && `${all ? "" : "At least "}${pct}% of ${hit[0].revenue.of}.`, spread && `Several patents, no single year: ${spread}.`, !all && `Dates confirmed for ${dated.length} of ${top.length} top sellers.`].filter(Boolean).join(" ") };
}
/** The seller that added the most money in a year and the one that lost the most, as a share of revenue. */
function swings(c: C) {
  const l = c.sellers.slice(0, TOP).filter((x) => x.revenue.change).map((x) => ({ x, n: x.revenue.pct - x.revenue.pct / (1 + x.revenue.change! / 100) })).sort((a, b) => b.n - a.n), up = l[0], down = l[l.length - 1];
  const say = (n: number) => n >= 200 ? "more than tripled" : `${n > 0 ? "up" : "down"} ${Math.abs(n)}%`;
  return [up?.n > 0 && `Biggest gain: ${up.x.name}, ${say(up.x.revenue.change!)}.`, down?.n < 0 && `Biggest drop: ${down.x.name}, ${say(down.x.revenue.change!)}.`].filter(Boolean).join(" ");
}
const Soon = ({ c }: { c: C }) => c.soon && <><Link href={c.soon.href}>{c.soon.name}</Link>, phase 3 trial due to finish <Out href={c.soon.url}>{c.soon.when}</Out></>;
/** How today's sellers, ending patents and new drugs fit together, left to right. */
function Story({ c, next }: { c: C; next: string | null }) {
  const gone = cliff(c), p3 = new Set(c.areas.flatMap((a) => a.fresh.filter((p) => p.stage === "Phase 3").map((p) => p.name))).size, won = c.news.filter((x) => x.kind === "Approved"), wait = new Set(c.news.filter((x) => x.kind === "Filed").map((x) => x.name));
  const come = [won.length > 0 && `${won.length} approved in the past year`, wait.size > 0 && `${wait.size} with the FDA`, p3 > 0 && `${p3} in phase 3`].filter(Boolean).join(", ");
  return <section className="starts" aria-label="Portfolio story"><h2>Portfolio story</h2><ol className="story">
    <li><h3>Earns the money now</h3><p>{c.sellers.slice(0, 3).map((x) => `${x.name} (${x.revenue.share})`).join(", ")}</p><p className="muted">Share of {c.sellers[0].revenue.of}. {swings(c)} <a href="#sellers">See the table</a></p></li>
    <li><h3>Patent cliff by {SOON}</h3><p>{gone.main}</p><p className="muted">{gone.more} {gone.hit > 0 && "Cheaper copies can follow, so new drugs need to replace those sales."}</p></li>
    <li><h3>New drugs coming</h3><p>{come || "None in late trials"}</p><p className="muted">{next && (next.startsWith("No ") ? `${next}. ` : `Most in ${next}. `)}{c.soon && <>Next up: <Soon c={c} />.</>}</p></li>
  </ol></section>;
}
/** The deals that brought in drugs the company still lists, oldest first. */
const Deals = ({ l }: { l: C["deals"] }) => <section className="starts" aria-label="Key acquisitions"><h2>Key acquisitions</h2>
  {l.some((d) => d.draft) && <p className="tag">AI-written draft for your review</p>}
  <p className="muted">Companies it bought, and the drugs that came with them. Oldest first.</p>
  <ol className="deals">{l.map((d) => <li key={d.bought}><time>{d.when}</time><h3>{d.bought}</h3><p>{d.text}</p><ul>{d.drugs.map((x) => <li key={x.name}><Link href={x.href}><Name n={x.name} g={x.generic} /></Link>{x.stage && <small>{x.stage === "Filed" ? "With the FDA" : `In ${x.stage.toLowerCase()}`}</small>}</li>)}</ul></li>)}</ol>
  <p className="muted"><Cited>Sources: {l.flatMap((d) => d.sources).map((x, i) => <span key={x.url}>{i > 0 && ", "}<Out href={x.url}>{x.source}</Out></span>)}</Cited></p></section>;
const Items = ({ l }: { l: C["news"] }) => <dl className="facts news">{l.map((x) => <div key={x.kind + x.name + x.text}><dt>{x.kind === "Filed" ? x.when : <Out href={x.url}>{x.when}</Out>}</dt><dd><Link href={x.href}><Name n={x.name} g={x.generic} /></Link><small>{x.text}</small></dd></div>)}</dl>;
const FEW = 5;
/** The past 12 months, newest first, with anything waiting on the FDA at the top. New uses of older drugs sit below, so they don't bury new drugs. */
function Fresh({ c }: { c: C }) {
  const main = c.news.filter((x) => x.kind !== "Use"), uses = c.news.filter((x) => x.kind === "Use");
  return <Fold id="new" title="What’s new">
    {c.news.some((x) => x.draft) && <p className="tag">AI-written draft for your review</p>}
    {main.length ? <Items l={main} /> : <p>No brand-new drug approvals found in the past 12 months.</p>}
    {uses.length > 0 && <><h3>New and expanded indications</h3><p className="muted">An indication is a use the FDA has approved. These are for drugs already on the market.</p><Items l={uses.slice(0, FEW)} />{uses.length > FEW && <details className="more"><summary>See {uses.length - FEW} more</summary><Items l={uses.slice(FEW)} /></details>}</>}
    <p className="muted">{HAS_USES ? "Approvals and indications" : "Approvals of new drugs"} since {SINCE_TEXT}, from FDA labels. Filings and trial results cover only drugs with a full profile.</p></Fold>;
}
/** What earns the money: biggest first, straight from the company's own results. */
function Sellers({ c }: { c: (typeof COMPANIES)[number] }) {
  const row = (x: (typeof c.sellers)[number]) => <tr key={x.name}><th scope="row">{x.href ? <Link href={x.href}><Name n={x.name} g={x.generic} /></Link> : <Name n={x.name} g={x.generic} />}{x.revenue.note && <small>{x.revenue.note}</small>}</th><td className="num" data-label={`Sales, ${c.total!.year}`}>{x.revenue.sold}{x.revenue.world && <small>worldwide</small>}</td><td className="part" data-label={`Share of ${x.revenue.of}`}><b>{x.revenue.share}</b><i aria-hidden="true"><u style={{ width: `${Math.max(1, x.revenue.pct)}%` }} /></i></td><td data-label="Change in a year"><Move n={x.revenue.change} /></td><td className="ends" data-label="US patent ends">{x.patent ? <><Out href={x.patent.url}>{x.patent.short}{x.patent.pending && " (in progress)"}</Out>{x.patent.note && <small>{x.patent.note}</small>}</> : <span className="muted">Not confirmed</span>}</td></tr>;
  const from = [...new Map([...(c.total ? [c.total] : []), ...c.sellers.map((x) => x.revenue)].map((x) => [x.url, x.source])).entries()];
  return <Fold id="sellers" title={topOf(c)}>
    <div className="scroll" tabIndex={0} role="region" aria-label={`Top sellers at ${c.name}`}><table className="sell"><thead><tr><th scope="col">Drug</th><th scope="col" className="num">Sales, {c.total!.year}</th><th scope="col">Share of {c.sellers[0].revenue.of}</th><th scope="col">Change in a year</th><th scope="col">US patent ends</th></tr></thead><tbody>{c.sellers.slice(0, TOP).map(row)}</tbody></table></div>
    <p className="muted">Once a patent ends, cheaper copies can launch and sales usually drop. Years are for the main US patent or FDA exclusivity; lawsuits and settlements can move them. “In progress” means a decision that could change the year is still open.</p>
    <p className="muted">{c.gap && `${c.gap} `}{c.sellers.some((x) => !x.revenue.world) && "US sales as each company reports them. "}<Cited>Sources: {from.map(([u, t], i) => <span key={u}>{i > 0 && ", "}<Out href={u}>{t}</Out></span>)}</Cited></p></Fold>;
}
/** Step 2: a snapshot of the company, then its therapy areas. */
export default async function Page({ params }: P) {
  const c = await get(params), now = most(c.areas, (a) => a.products.length, c.products, "product"), next = most(c.areas, (a) => a.fresh.length, c.fresh, "new drug");
  return (
    <>
      <h1>{c.name}</h1>
      <section className="glance" aria-label="Summary"><div className="bar"><h2>In brief</h2><Src /></div>
        {c.about && <p className="is">{c.about.text} <Cited><small><Out href={c.about.url}>{c.about.source}</Out></small></Cited>{c.about.draft && <span className="tag">Draft for your review</span>}{c.about.known && <small className="why"><span>{c.about.known.why} <Cited><Out href={c.about.known.url}>{c.about.known.source}</Out></Cited></span></small>}</p>}
        <dl className="facts">
          {c.total && <div><dt>{c.total.label}</dt><dd>{c.total.text}<small>{c.total.more} <Cited><Out href={c.total.url}>{c.total.source}</Out></Cited></small></dd></div>}
          {!c.total && <div><dt>Revenue</dt><dd>Not checked yet</dd></div>}
          {now && <div><dt>Most products in</dt><dd>{now}</dd></div>}
          {!c.sellers.length && next && <div><dt>Most new drugs in</dt><dd>{next}</dd></div>}
          {!c.sellers.length && c.soon && <div><dt>Next up</dt><dd><Soon c={c} />{c.soon.uses[0] && <small>{c.soon.uses[0]}</small>}</dd></div>}
        </dl>
      </section>
      {c.sellers.length > 0 && <Story c={c} next={next} />}
      {c.deals.length > 0 && <Deals l={c.deals} />}
      <Fresh c={c} />
      {c.sellers.length > 0 && <Sellers c={c} />}
      <Fold title="Products and pipeline"><p className="muted">Tap a stage to see its drugs.</p>
        <Stages c={c} />
        <p className="muted">Sorted automatically from FDA labels and ClinicalTrials.gov on {PULLED}, so a few drugs may sit in the wrong area. Filings show only for drugs with a full profile. <Link href="/companies/">Compare all {COMPANIES.length} portfolios</Link></p></Fold>
    </>
  );
}
