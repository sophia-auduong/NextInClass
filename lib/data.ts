import drugsJson from "@/data/drugs.json";
import rowsJson from "@/data/rows.json";
import labelsJson from "@/data/generated/labels.json";
import trialsJson from "@/data/generated/trials.json";
import meta from "@/data/generated/meta.json";
import signoff from "@/data/signoff.json";
import scope from "@/data/scope.json";
import companies from "@/data/companies.json";

export type Ind = "pso" | "uc" | "cd" | "cf";
export const IND: Record<Ind, string> = { pso: "Plaque psoriasis", uc: "Ulcerative colitis", cd: "Crohn’s disease", cf: "Cystic fibrosis" };
/** The therapy area each disease sits under on company pages. */
export const AREA_OF: Record<Ind, string> = { pso: "immunology", uc: "immunology", cd: "immunology", cf: "respiratory" };
export const STAGES = ["Marketed", "Filed", "Phase 3", "Phase 2"] as const;
export type Stage = (typeof STAGES)[number];

export type Drug = { id: string; brand: string | null; generic: string; company: string; modality: string; mechanism: string; pathway: string; terms: string[]; indications: Ind[] };
/** `kind: "points"` is an average gain over the comparison, not a share of people. `tie` means the trial only set out to show “no worse”. */
export type Efficacy = { kind?: "points"; tie?: boolean; n?: number; more?: { text: string; quote: string }[]; endpoint: string; trial: string; nct: string | null; drug: number; placebo: number; comparator?: string; arm: string | null; source: string; note?: string | null; noteUrl?: string };
export type Catalyst = { kind: "trial" | "regulatory" | "company" | "none"; text: string; nct?: string; date?: string | null; when?: string; url?: string };
type Curated = { status: Stage; population: string | null; dosing: string | null; route: string | null; efficacy: Efficacy | null; efficacyPending?: string | null; catalyst?: Catalyst };
type Label = { url: string; effective: string; firstApproval: string | null; boxedWarningText: string | null; biosimilars: { name: string; application: string }[] };
export type Trial = { nct: string; title: string; phase: number; status: string; completion: string | null; sponsor: string; sponsorClass: string };
export type Row = Curated & { key: string; drug: Drug; ind: Ind; label: Label | null; boxed: string | null; trials: Trial[]; active: number; catalyst?: Catalyst & { date: string | null; when: string; url: string } };

const labels = labelsJson as unknown as Record<string, Label | null>;
const trials = trialsJson as unknown as Record<string, Trial[]>;
const curated = rowsJson as unknown as Record<string, Curated>;
export const DRUGS = drugsJson as unknown as Drug[];
export const REFRESHED = meta.refreshed;
export const SIGNED_OFF = signoff as Record<string, boolean>;
export const SCOPE = scope as Record<string, { in: string[]; out: string[] }>;
export const labelUrl = (id: string) => labels[id]!.url;
export const ctgov = (nct: string) => `https://clinicaltrials.gov/study/${nct}`;

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function fmt(d: string | null | undefined): string {
  if (!d) return "Not stated";
  const s = d.includes("-") ? d.split("-") : [d.slice(0, 4), d.slice(4, 6)];
  return s[1] ? `${MON[+s[1] - 1]} ${s[0]}` : s[0];
}
const ACTIVE = new Set(["RECRUITING", "ACTIVE_NOT_RECRUITING", "NOT_YET_RECRUITING", "ENROLLING_BY_INVITATION"]);

function boxedSummary(t: string | null | undefined): string | null {
  if (!t) return null;
  const topics = ([["liver injury", /liver (injury|failure)/i], ["serious infections", /serious infections/i], ["death", /mortality/i], ["cancer", /malignan/i], ["heart events", /cardiovascular/i], ["blood clots", /thrombosis/i], ["suicidal thoughts", /suicid/i], ["brain infection (PML)", /multifocal leukoencephalopathy/i]] as const).filter(([, re]) => re.test(t)).map(([n]) => n);
  return topics.join(", ");
}

export const ROWS: Row[] = DRUGS.flatMap((drug) => drug.indications.map((ind): Row => {
  const key = `${drug.id}:${ind}`, c = curated[key], label = labels[drug.id] ?? null, t = trials[key] ?? [];
  const k = c.catalyst;
  const trial = k?.nct ? t.find((x) => x.nct === k.nct) : undefined;
  return {
    ...c, key, drug, ind, trials: t, active: t.filter((x) => ACTIVE.has(x.status) && x.sponsorClass === "INDUSTRY").length,
    label: c.status === "Marketed" ? label : null, boxed: boxedSummary(label?.boxedWarningText),
    catalyst: k && { ...k, date: trial?.completion ?? k.date ?? null, when: trial ? fmt(trial.completion) : k.when ?? "", url: k.nct ? ctgov(k.nct) : k.url ?? "" },
  };
}));

/** Combinations list each part, joined with " + ". */
const parts = (s: string) => s.split(" + ");
const overlap = (a: string, b: string) => parts(a).some((x) => parts(b).includes(x));
export const name = (d: Drug) => d.brand ?? d.generic;
export const slug = (s: string) => s.toLowerCase().replace(/α/g, "a").replace(/β/g, "b").replace(/&/g, "-and-").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const uniq = <T,>(a: T[]) => [...new Set(a)];

/** `notes` names the area whose scope, sign-off and summary a single-disease page shares. */
export type View = { slug: string; title: string; kind: "area" | "mechanism"; rows: Row[]; aliases: string[]; notes?: string };
export const AREAS: View[] = [
  { slug: "psoriasis", title: "Plaque psoriasis", kind: "area", rows: ROWS.filter((r) => r.ind === "pso"), aliases: ["psoriasis", "pso", "skin"] },
  { slug: "ibd", title: "Inflammatory bowel disease", kind: "area", rows: ROWS.filter((r) => r.ind === "uc" || r.ind === "cd"), aliases: ["ibd"] },
  { slug: "ulcerative-colitis", title: IND.uc, kind: "area", rows: ROWS.filter((r) => r.ind === "uc"), aliases: ["uc", "colitis"], notes: "ibd" },
  { slug: "crohns-disease", title: IND.cd, kind: "area", rows: ROWS.filter((r) => r.ind === "cd"), aliases: ["crohn's disease", "crohns disease", "crohn disease", "cd"], notes: "ibd" },
];
export const MECHANISMS: View[] = uniq([...DRUGS.map((d) => d.mechanism), ...DRUGS.flatMap((d) => parts(d.pathway))]).map((m) => ({
  slug: slug(m), title: m, kind: "mechanism" as const, rows: ROWS.filter((r) => r.drug.mechanism === m || parts(r.drug.pathway).includes(m)),
  aliases: /IL-23/.test(m) ? ["il-23", "il23"] : /JAK|TYK2/.test(m) ? ["jak", "tyk2", "janus kinase"] : [],
})).filter((v, i, a) => a.findIndex((x) => x.slug === v.slug) === i);

export const TIERS = ["Same target", "Same pathway", "Different pathway"] as const;
export function competitors(row: Row) {
  const others = ROWS.filter((r) => r.ind === row.ind && r.drug.id !== row.drug.id);
  return TIERS.map((tier) => ({ tier, rows: others.filter((r) => tier === (r.drug.mechanism === row.drug.mechanism ? "Same target" : overlap(r.drug.pathway, row.drug.pathway) ? "Same pathway" : "Different pathway")) }));
}
export type Hit = { label: string; type: string; href: string; keys: string };
export const HITS: Hit[] = [
  ...companies.companies.map((c) => ({ label: c.name, type: "Company", href: `/company/${slug(c.name)}/`, keys: `${c.name}|${c.aka}` })).sort((a, b) => a.label.localeCompare(b.label)),
  ...AREAS.map((a) => ({ label: a.title, type: "Disease", href: `/area/${a.slug}/`, keys: [a.title, ...a.aliases].join("|") })),
  ...MECHANISMS.map((m) => ({ label: m.title, type: "Mechanism", href: `/mechanism/${m.slug}/`, keys: [m.title, ...m.aliases].join("|") })),
  ...DRUGS.map((d) => ({ label: d.brand ? `${d.brand} (${d.generic})` : d.generic, type: `Drug, ${d.company}`, href: `/drug/${d.id}/`, keys: [d.brand ?? "", d.generic, ...d.terms].join("|") })),
];
