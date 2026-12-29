import made from "@/data/generated/companies.json";
import aboutOf from "@/data/about.json";
import config from "@/data/companies.json";
import dealsOf from "@/data/deals.json";
import freshOf from "@/data/new.json";
import readouts from "@/data/readouts.json";
import sales from "@/data/revenue.json";
import { AREA_OF, DRUGS, IND, ROWS, fmt, name, slug, type Drug } from "@/lib/data";
import { patent, type Patent } from "@/lib/patents";
import { companyTotal, gapOf, other, revenue, sellersOf, type Revenue } from "@/lib/revenue";

type RawProduct = { name: string; generic: string; approved: string | null; url: string; partner: string | null; areas: string[] };
type RawPipe = { name: string; approved: boolean; area: string; phase: number; trials: number; uses: string[]; next: string | null; nct: string; alt: string[] };
/** `full` marks a drug with its own reviewed page. */
export type Product = { name: string; generic: string; approved: string | null; url: string; partner: string | null; href: string; full: boolean; revenue: Revenue | null };
export type Pipe = { name: string; generic: string | null; approved: boolean; stage: "Filed" | "Phase 3" | "Phase 2"; uses: string[]; next: string | null; url: string; href: string; full: boolean };
export type Area = { id: string; title: string; products: Product[]; fresh: Pipe[]; more: Pipe[] };
export type Company = { about: About | null; deals: Deal[]; name: string; slug: string; areas: Area[]; products: number; fresh: number; news: News[]; total: ReturnType<typeof companyTotal>; gap: string | null; sellers: { name: string; generic: string | null; href: string | null; revenue: Revenue; patent: Patent | null }[]; soon: { name: string; href: string; when: string; url: string; uses: string[] } | null };

/** One line on what the company is, plus why its landmark drug mattered, if it has one. A draft until reviewed, so it stays off the published site. */
type About = { text: string; source: string; url: string; known?: { why: string; source: string; url: string }; draft: boolean };
const about = (n: string): About | null => { const a = (aboutOf.companies as Record<string, Omit<About, "draft">>)[n]; return a && (aboutOf.reviewed || process.env.NODE_ENV === "development") ? { ...a, draft: !aboutOf.reviewed } : null; };
/** A merger or acquisition that brought in a drug the company still lists. A draft until reviewed, like the one-liners. */
export type Deal = { when: string; bought: string; text: string; drugs: { name: string; generic: string | null; href: string; stage: string | null }[]; sources: { source: string; url: string }[]; draft: boolean };
type RawDeal = { draft?: boolean; when: string; bought: string; text: string; brought: string[]; sources: { source: string; url: string }[] };
function dealsFor(n: string, areas: Area[]): Deal[] {
  const dev = process.env.NODE_ENV === "development";
  if (!dealsOf.reviewed && !dev) return [];
  const at = <T extends { name: string }>(l: T[], x: string) => l.find((p) => p.name.toLowerCase() === x.toLowerCase());
  return ((dealsOf.companies as Record<string, RawDeal[]>)[n] ?? []).filter((d) => dev || !d.draft).map((d) => ({ when: fmt(d.when), bought: d.bought, text: d.text, sources: d.sources.map(({ source, url }) => ({ source, url })), draft: !dealsOf.reviewed || !!d.draft,
    drugs: d.brought.flatMap((b) => { const sold = at(areas.flatMap((a) => a.products), b), p = sold ?? at(areas.flatMap((a) => a.fresh).sort((x, y) => STAGE.indexOf(x.stage) - STAGE.indexOf(y.stage)), b); return p ? [{ name: p.name, generic: p.generic, href: p.href, stage: "stage" in p ? p.stage : null }] : []; }) }));
}
export const PULLED = made.refreshed;
/** One thing that happened in the past 12 months. `draft` marks a phrase nobody has reviewed yet. */
export type News = { kind: "Filed" | "Approved" | "Result" | "Use"; name: string; generic: string | null; href: string; when: string; url: string; text: string; draft: boolean };
export const SINCE = `${+PULLED.slice(0, 4) - 1}${PULLED.slice(4)}`;
const DEV = process.env.NODE_ENV === "development", TREATS = freshOf.treats as Record<string, { text: string; draft?: boolean }>, USES = (freshOf.reviewed || DEV ? Object.fromEntries(Object.entries(freshOf.uses as Record<string, { on: string; wider: boolean; text: string; draft?: boolean }[]>).map(([n, l]) => [n, l.filter((u) => DEV || !u.draft)])) : {}) as Record<string, { on: string; wider: boolean; text: string; draft?: boolean }[]>, DATED = freshOf.results as Record<string, string>, LINES = readouts.rows as Record<string, { line: string }>;
/** False on a published site until the phrases are approved, so the page doesn't claim to list new uses. */
export const HAS_USES = Object.keys(USES).length > 0;
const mid = (t: string) => t.startsWith("Crohn") ? t : t[0].toLowerCase() + t.slice(1);
/** New approvals and new uses come from FDA labels for every company. Filings and results exist only for drugs with a full profile. */
function newsOf(c: string, areas: Area[]): News[] {
  const day = (p: RawProduct) => (p.approved ?? "").replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3"), rows = ROWS.filter((r) => makers(r.drug).includes(c) && r.status !== "Marketed");
  const approved = RAW[c].products.filter((p) => day(p) >= SINCE).map((p) => { const t = DEV || (freshOf.reviewed && !TREATS[p.name]?.draft) ? TREATS[p.name] : undefined, at = areas.flatMap((a) => a.products).find((x) => x.name === p.name || x.url === p.url); return { on: day(p), kind: "Approved" as const, name: p.name, generic: p.generic, href: at?.href ?? live(p.name, slug(c), p.areas[0]), when: fmt(p.approved!), url: p.url, text: t ? `FDA approved it for ${t.text}.` : `New FDA approval in ${mid(TITLES[p.areas[0]])}.`, draft: !!t && (!!t.draft || !freshOf.reviewed) }; });
  const uses = RAW[c].products.flatMap((p) => (USES[p.name] ?? []).filter((u) => u.on >= SINCE).map((u) => { const at = areas.flatMap((a) => a.products).find((x) => x.url === p.url); return { on: u.on, kind: "Use" as const, name: p.name, generic: p.generic, href: at?.href ?? live(p.name, slug(c), p.areas[0]), when: fmt(u.on), url: p.url, text: `${u.wider ? "Expanded indication" : "New indication"}: ${u.text}.`, draft: !!u.draft || !freshOf.reviewed }; }));
  const filed = rows.filter((r) => r.status === "Filed").map((r) => ({ on: "9", kind: "Filed" as const, name: name(r.drug), generic: r.drug.brand ? r.drug.generic : null, href: `/drug/${r.drug.id}/`, when: "With the FDA", url: r.catalyst!.url, text: `Filed for ${mid(IND[r.ind])}. ${r.catalyst!.text}${r.catalyst!.date ? `: ${r.catalyst!.when}` : ""}.`, draft: false }));
  const results = readouts.reviewed || DEV ? rows.filter((r) => (DATED[r.key] ?? "") >= SINCE).map((r) => ({ on: DATED[r.key], kind: "Result" as const, name: name(r.drug), generic: r.drug.brand ? r.drug.generic : null, href: `/drug/${r.drug.id}/`, when: fmt(DATED[r.key]), url: r.efficacy!.source, text: `Result in ${mid(IND[r.ind])}: ${mid(LINES[r.key].line)}`, draft: !readouts.reviewed })) : [];
  return [...filed, ...approved, ...results, ...uses].sort((a, b) => b.on.localeCompare(a.on)).map(({ on, ...x }) => x);
}
const RAW = made.companies as Record<string, { products: RawProduct[]; pipeline: RawPipe[] }>, TITLES = made.areas as Record<string, string>;
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const home = (d: Drug) => AREA_OF[d.indications[0]];
const makers = (d: Drug) => d.company.split(" / ");
/** Where a drug opens: its reviewed page, or the live lookup with a way back. */
const live = (n: string, co: string, area: string) => `/explore/?${new URLSearchParams({ q: n.replace(/\s*\([^)]*\)/g, ""), as: "drug", co, area })}`;
const STAGE = ["Filed", "Phase 3", "Phase 2"] as const;

/** Areas with the biggest known sellers come first, then the busiest pipelines. */
const earns = (a: Area) => a.products.reduce((n, p) => n + (p.revenue?.pct ?? 0), 0);
function build(c: { name: string }): Company {
  const co = slug(c.name), { products, pipeline } = RAW[c.name], mine = DRUGS.filter((d) => makers(d).includes(c.name));
  const names = (d: Drug) => [d.brand ?? "", d.generic, ...d.terms].map(key).filter((k) => k.length > 3);
  const reviewed = (ks: string[]) => mine.find((d) => names(d).some((n) => ks.includes(n)));
  const areas = Object.entries(TITLES).map(([id, title]): Area => {
    const sold: Product[] = products.filter((p) => p.areas.includes(id)).map((p) => {
      // A full profile covers only the diseases we track, so the same drug in another area opens the live lookup.
      const d = reviewed([key(p.name)]), full = !!d && home(d) === id;
      return { name: p.name, generic: p.generic, approved: p.approved && fmt(p.approved), url: p.url, partner: p.partner, href: full ? `/drug/${d.id}/` : live(p.name, co, id), full, revenue: other(p.name, c.name) ?? (d ? revenue(d.id).revenue : null) };
    });
    const pipe: Pipe[] = pipeline.filter((p) => p.area === id && !(id === "other" && p.uses.every((u) => u === "Not stated"))).map((p) => {
      const m = reviewed([key(p.name), ...p.alt]), d = m && home(m) === id ? m : undefined, filed = !!d && ROWS.some((r) => r.drug.id === d.id && r.status === "Filed");
      return { name: d ? name(d) : p.name, generic: d ? d.brand ? d.generic : null : products.find((x) => x.name === p.name)?.generic ?? null, approved: p.approved, stage: filed ? "Filed" : p.phase === 3 ? "Phase 3" : "Phase 2", uses: p.uses.filter((u) => u !== "Not stated"), next: p.next && fmt(p.next), url: `https://clinicaltrials.gov/study/${p.nct}`, href: d ? `/drug/${d.id}/` : live(p.name, co, id), full: !!d };
    });
    // Reviewed drugs the automatic pull missed, such as ones whose trials have all finished.
    for (const d of mine.filter((x) => home(x) === id)) {
      const rows = ROWS.filter((r) => r.drug.id === d.id), on = rows.find((r) => r.status === "Marketed"), wait = rows.filter((r) => r.status !== "Marketed"), href = `/drug/${d.id}/`;
      if (on?.label && !sold.some((p) => p.href === href)) sold.push({ name: name(d), generic: d.generic, approved: fmt(on.label.firstApproval), url: on.label.url, partner: null, href, full: true, revenue: revenue(d.id).revenue });
      const next = wait.find((r) => r.catalyst)?.catalyst;
      if (wait.length && !on && !pipe.some((p) => p.href === href)) pipe.push({ name: name(d), generic: d.brand ? d.generic : null, approved: false, stage: STAGE.find((s) => wait.some((r) => r.status === s))!, uses: wait.map((r) => IND[r.ind]), next: next?.when ?? null, url: next?.url ?? href, href, full: true });
    }
    const order = (a: Pipe, b: Pipe) => STAGE.indexOf(a.stage) - STAGE.indexOf(b.stage) || +b.full - +a.full;
    return { id, title, products: sold.sort((a, b) => +b.full - +a.full), fresh: pipe.filter((p) => !p.approved).sort(order), more: pipe.filter((p) => p.approved).sort(order) };
  }).filter((a) => a.products.length + a.fresh.length + a.more.length).sort((a, b) => +(a.id === "other") - +(b.id === "other") || earns(b) - earns(a) || b.fresh.length - a.fresh.length || b.products.length - a.products.length);
  const known = [...Object.entries(sales.drugs).filter(([, s]) => s.company === c.name).map(([id]) => { const d = DRUGS.find((x) => x.id === id)!; return { name: name(d), href: `/drug/${id}/`, revenue: revenue(id).revenue! }; }),
    ...sellersOf(c.name).map((s) => { const n = s.name.replace(/ and .*| Therapeutic$/, ""), d = reviewed([key(s.name)]); return { name: s.name, href: s.group ? null : d ? `/drug/${d.id}/` : `/explore/?${new URLSearchParams({ q: n, as: "drug", co })}`, revenue: s.revenue }; })];
  // The next phase 3 trial of a new drug to finish, from today's pull onward.
  const due = pipeline.filter((p) => !p.approved && p.phase === 3 && p.next && p.next >= PULLED.slice(0, p.next.length)).sort((a, b) => a.next!.localeCompare(b.next!))[0];
  const at = due && areas.flatMap((a) => a.fresh).find((p) => p.url.endsWith(due.nct));
  return { name: c.name, slug: co, about: about(c.name), deals: dealsFor(c.name, areas), news: newsOf(c.name, areas), soon: at ? { name: at.name, href: at.href, when: fmt(due.next!), url: at.url, uses: at.uses } : null, areas, products: new Set(areas.flatMap((a) => a.products.map((p) => p.name))).size, fresh: new Set(areas.flatMap((a) => a.fresh.map((p) => p.name))).size, total: companyTotal(c.name), gap: gapOf(c.name), sellers: known.map((x) => ({ ...x, generic: DRUGS.find((d) => d.brand === x.name)?.generic ?? products.find((p) => p.name === x.name)?.generic ?? null, patent: patent(x.name) })).sort((a, b) => b.revenue.pct - a.revenue.pct) };
}
export const COMPANIES: Company[] = config.companies.map(build).sort((a, b) => a.name.localeCompare(b.name));
export const COMPANY_NAMES = Object.fromEntries(COMPANIES.map((c) => [c.slug, c.name]));
export const AREA_TITLES = TITLES;
