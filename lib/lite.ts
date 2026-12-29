import diseases from "@/data/diseases.json";
import facts from "@/data/generated/facts.json";
import readouts from "@/data/readouts.json";
import summaries from "@/data/summaries.json";
import madeOf from "@/data/made.json";
import targetsOf from "@/data/targets.json";
import peopleOf from "@/data/people.json";
import apartOf from "@/data/apart.json";
import areaNames from "@/data/generated/companies.json";
import { patent, type Patent } from "@/lib/patents";
import { revenue, type Revenue } from "@/lib/revenue";
import { AREA_OF, DRUGS, IND, REFRESHED, ROWS, competitors, ctgov, fmt, labelUrl, name, slug, type Ind, type Row, type Stage } from "@/lib/data";

/** Unreviewed writing shows in local preview only, never in the published build. */
const PREVIEW = process.env.NODE_ENV === "development";
type Readout = { line: string; testing: string | null; brand: string[]; careful: string[]; who: string[] | null; n: number | null };
type TrialFact = { n: number | null; planned: boolean; randomized: boolean; blinded: boolean; countries: number; sponsor: string };
const FACTS = facts as Record<string, TrialFact>;
const READOUTS = readouts.rows as Record<string, Readout>;

/** What a drug does and is made of, in plain words. */
export type Made = { /** Stands in for the drug type when that would mislead, as with pills that combine several drugs. */ type?: string; does: string; made: string | null };
export type Written = Record<string, Made & { type: string; source: string; url: string; reviewed?: string | null }>;
const MADE = (PREVIEW || madeOf.reviewed ? madeOf.drugs : {}) as Record<string, Made>;
/** What sets a drug apart from its competitors: one line, the science behind it, and what it doesn’t prove. */
export type Apart = { line: string; how: string; limit: string; draft: boolean; from: { name: string; url: string }[] };
type ApartCite = { label?: string; source?: string; url?: string };
function apart(id: string): Apart | null {
  const a = PREVIEW || apartOf.reviewed ? (apartOf.drugs as unknown as Record<string, { line: string; how: string; limit: string; cites: ApartCite[] }>)[id] : undefined;
  if (!a) return null;
  const from = a.cites.map((c) => c.url ? { name: c.source!, url: c.url } : { name: `${name(DRUGS.find((d) => d.id === c.label)!)} label`, url: labelUrl(c.label!) });
  return { line: a.line, how: a.how, limit: a.limit, draft: !apartOf.reviewed, from: from.filter((c, i) => from.findIndex((x) => x.url === c.url) === i) };
}
/** The same for drugs without a full profile, written by hand from the source each one names. */
/** What a target or pathway is, in a sentence or two. A draft until reviewed, so it stays off the published site. */
export const about = (title: string) => { const t = PREVIEW || targetsOf.reviewed ? (targetsOf.targets as Record<string, { text: string; cites: { source: string; url: string; quote: string }[] }>)[title] : undefined; return t ? { text: t.text, from: t.cites.filter((c, i, l) => l.findIndex((x) => x.url === c.url) === i), draft: !targetsOf.reviewed } : null; };
/** A line can be approved on its own, with its own `reviewed` date, before the whole file is. */
export const WRITTEN = Object.fromEntries(Object.entries(madeOf.others as Written).filter(([, o]) => PREVIEW || madeOf.reviewed || o.reviewed).map(([k, o]) => [k, { ...o, reviewed: o.reviewed ?? madeOf.reviewed }])) as Written;
export const MADE_DRAFT = !madeOf.reviewed;

export type Result = { points: boolean; tie: boolean; endpoint: string; trial: string; trialUrl: string | null; drug: number; other: number; versus: string; arm: string | null; src: string; srcName: string; published: boolean };
export type Lite = {
  key: string; id: string; name: string; generic: string | null; company: string; companySlug: string; ind: Ind; disease: string; status: Stage;
  mechanism: string; mechSlug: string; pathway: string; modality: string; route: string | null; how: string; dosing: string | null; population: string | null; boxed: string | null;
  label: { url: string; date: string; approved: string; biosimilars: number } | null; result: Result | null; pending: string | null;
  next: { kind: string; text: string; date: string | null; when: string; url: string; ahead: boolean } | null;
  read: { line: string | null; patients: string[]; testing: string | null; brand: string[]; careful: string[]; trial: string[]; more?: string | null; draft: boolean };
  area: { id: string; title: string }; made: (Made & { draft: boolean }) | null; apart: Apart | null; same: string[]; near: string[]; revenue: Revenue | null; noRevenue: string | null; patent: Patent | null;
};

function meaning(endpoint: string, ind: Ind): { did: string; define: string[] } {
  const e = endpoint.split(",")[0];
  if (e === "PASI 100") return { did: "had completely clear skin", define: ["PASI 100 means the skin score fell to zero."] };
  if (e.startsWith("PASI")) return { did: `had skin at least ${e.slice(5)}% better`, define: [`${e} means the skin score improved by at least ${e.slice(5)}%.`, "It scores the area affected, redness, thickness and scaling."] };
  if (/PGA|IGA/.test(e)) return { did: "had clear or almost clear skin", define: ["A doctor rated the skin on a short scale. 0 or 1 is the goal."] };
  if (e === "Endoscopic response") return { did: "had a much healthier-looking bowel", define: ["Seen on camera: the damage score dropped by at least half."] };
  if (/response/i.test(e)) return { did: "clearly improved", define: ["Response means clearly better, but not always symptom-free."] };
  return { did: "were in remission", define: [ind === "uc" ? "Remission: few or no symptoms, and usually a healed-looking bowel." : "Remission: symptoms dropped to a low level on a Crohn’s score.", "Exact definitions differ by trial."] };
}

function read(r: Row): Lite["read"] {
  const e = r.efficacy, w = PREVIEW || readouts.reviewed ? READOUTS[r.key] : undefined, marketed = r.status === "Marketed";
  const patients: string[] = [], trial: string[] = [];
  const vs = e?.comparator ?? "placebo";
  const gap = e && (e.kind === "points" ? e.tie ? `No worse than ${vs} on lung function: ${e.drug} points apart.` : `Lung function rose ${e.drug} points more than on ${vs}.` : `About ${e.drug - e.placebo} more people in every 100 than on ${vs}.`);
  if (e) {
    const m = meaning(e.endpoint, r.ind), t = e.endpoint.split(", ").slice(1).join(", ");
    if (e.kind === "points") patients.push(...(e.more ?? []).map((x) => x.text), "The score is how much air you can blow out in 1 second.", "It’s a percent of what’s expected for someone like you.");
    else patients.push(`At ${t}, ${e.drug} in 100 ${m.did}.`, gap!, ...m.define);
    const f = e.nct ? FACTS[e.nct] : null, n = w?.n ?? e.n ?? f?.n;
    if (n) trial.push(`${f?.planned && !w?.n && !e.n ? `About ${n.toLocaleString("en-US")} people planned` : `${n.toLocaleString("en-US")} people`}${f?.countries ? `, ${f.countries} countries` : ""}`);
    if (f?.randomized) trial.push(`Assigned by chance${f.blinded ? ", with treatment kept secret" : ""}`);
    if (w?.who) trial.push(...w.who);
    if (e.note) trial.push(...e.note.split(/(?<=[.%”]\.?) (?=[A-Z])/));
    if (f) trial.push(`Run by ${f.sponsor}`);
  }
  if (!marketed) return { line: w?.line ?? gap, patients, testing: w?.testing ?? null, brand: w?.brand ?? [], careful: w?.careful ?? [], trial, more: e?.noteUrl ?? null, draft: !readouts.reviewed };
  const twins = competitors(r)[0].rows.filter((x) => x.status === "Marketed"), rivals = twins.filter((x) => x.drug.company !== r.drug.company).length;
  const field = ROWS.filter((x) => x.ind === r.ind && x.status === "Marketed"), alone = field.every((x) => x.drug.company === r.drug.company);
  return {
    line: gap, patients, testing: null, trial, draft: false,
    brand: [alone ? `All ${field.length} approved drugs tracked here are ${r.drug.company}’s own.` : rivals ? `Shares its target with ${rivals} approved ${rivals === 1 ? "competitor" : "competitors"}: payers may treat them alike.` : twins.length ? `Shares its target only with ${twins.map((x) => name(x.drug)).join(" and ")}, from the same company.` : "The only approved drug here with this target.", ...(r.boxed ? ["Boxed warning: safety comes up early with doctors."] : [])],
    careful: e?.tie ? [`Built to show it’s no worse than ${vs}, not that it’s better.`, `Everyone took ${vs}’s ingredients for 4 weeks first.`] : ["One trial, taken from the FDA label.", "Don’t compare with other drugs: different patients and timing."],
  };
}
const how = (s: string | null) => !s ? "Not stated" : s.startsWith("Oral") ? "Pill" : s === "IV" ? "IV" : s.includes("IV") ? "IV, then injection" : "Injection";

export const LITE: Lite[] = ROWS.map((r) => {
  const e = r.efficacy, c = r.catalyst, [same, near] = competitors(r);
  return {
    key: r.key, id: r.drug.id, name: name(r.drug), generic: r.drug.brand ? r.drug.generic : null, company: r.drug.company, companySlug: slug(r.drug.company.split(" / ")[0]), ind: r.ind, disease: IND[r.ind], status: r.status,
    mechanism: r.drug.mechanism, mechSlug: slug(r.drug.mechanism), pathway: r.drug.pathway, modality: r.drug.modality, route: r.route, how: how(r.route), dosing: r.dosing, population: r.population, boxed: r.label ? r.boxed : null,
    label: r.label && { url: r.label.url, date: fmt(r.label.effective), approved: fmt(r.label.firstApproval), biosimilars: r.label.biosimilars.length },
    result: e && { points: e.kind === "points", tie: !!e.tie, endpoint: e.endpoint, trial: e.trial, trialUrl: e.nct ? ctgov(e.nct) : null, drug: e.drug, other: e.placebo, versus: e.comparator ?? "placebo", arm: e.arm, src: e.source === "label" ? r.label!.url : e.source, srcName: e.source === "label" ? "FDA label" : e.source.includes("pubmed") ? "Published paper" : "Company release, no paper found", published: e.source === "label" || e.source.includes("pubmed") },
    pending: r.efficacyPending ?? null, next: c ? { kind: c.kind, text: c.text, date: c.date, when: c.when, url: c.url, ahead: !!c.date && c.date >= REFRESHED.slice(0, c.date.length) } : null,
    area: { id: AREA_OF[r.ind], title: (areaNames.areas as Record<string, string>)[AREA_OF[r.ind]] }, made: MADE[r.drug.id] ? { type: MADE[r.drug.id].type, does: MADE[r.drug.id].does, made: MADE[r.drug.id].made, draft: MADE_DRAFT } : null, apart: apart(r.drug.id), read: read(r), same: same.rows.map((x) => x.key), near: near.rows.map((x) => x.key), ...revenue(r.drug.id), patent: patent(r.drug.brand),
  };
});

export type Cite = { label: string; url: string | null; key: string | null };
export type Summary = { draft: boolean; sections: { title: string; items: { text: string; cites: Cite[] }[] }[] };
export function summary(area: string): Summary | null {
  const s = (summaries as Record<string, { reviewed: string | null; sections: { title: string; items: { text: string; cites: string[] }[] }[] }>)[area];
  if (!s || (!s.reviewed && !PREVIEW)) return null;
  const cite = (c: string): Cite => {
    if (c === "crowding") return { label: "Table below", url: null, key: null };
    const [key, field] = c.split("."), r = LITE.find((x) => x.key === key)!;
    return field === "label" ? { label: `${r.name} label`, url: r.label!.url, key } : field === "efficacy" ? { label: `${r.name} result`, url: r.result!.src, key } : { label: `${r.name} milestone`, url: r.next!.url, key };
  };
  return { draft: !s.reviewed, sections: s.sections.map((x) => ({ title: x.title, items: x.items.map((i) => ({ text: i.text, cites: i.cites.map(cite).filter((c, k, a) => a.findIndex((x) => x.label === c.label) === k) })) })) };
}
export type Count = { n: number; text: string; who: string; source: string; url: string };
export type Fact = { text: string; source: string; url: string };
/** US patient numbers and trends for diseases without their own page, by every name people search. Drafts stay off the published site. */
export type Crowd = { us: Fact & { who: string; also?: { source: string; url: string } }; trend: Fact & { dir: string; label: string }; draft: boolean };
export const CROWDS: Record<string, Crowd> = Object.fromEntries(Object.values(PREVIEW || peopleOf.reviewed ? peopleOf.diseases : {}).flatMap((d) => d.names.map((n) => [n, { us: d.us, trend: d.trend, draft: !peopleOf.reviewed }])));
export type Level = { name: string; means: Fact; treat: Fact };
export type Disease = { ind: Ind; name: string; rare: boolean; us: Count; what: Fact; trend: Fact & { dir: "up" | "flat" | "down"; label: string }; burden: Fact[]; levels: Level[] };
export type Explain = { draft: boolean; rule: { text: string; source: string; url: string }; list: Disease[] };
/** "Rare" is worked out from the US count, so the label and the number can't disagree. */
export function explain(inds: Ind[]): Explain | null {
  if (!diseases.reviewed && !PREVIEW) return null;
  const people = diseases.people as unknown as Record<Ind, { us: Count }>;
  return { draft: !diseases.reviewed, rule: diseases.rare, list: inds.map((i) => ({ ind: i, name: IND[i], rare: people[i].us.n < diseases.rare.under, us: people[i].us, ...(diseases.diseases as Record<Ind, Pick<Disease, "what" | "trend" | "burden" | "levels">>)[i] })) };
}
