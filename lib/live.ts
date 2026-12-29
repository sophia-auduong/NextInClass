/** Live lookup for any disease or drug. Runs in the visitor's browser, straight from ClinicalTrials.gov and openFDA. */
import alsoOf from "@/data/also.json";
import { brief } from "@/lib/wording";
export type Mode = "disease" | "drug";
export type Approved = { generic: string; brand: string; company: string; date: string | null };
export type Found = { name: string; company: string; phase: string; trials: number; next: string | null; nct: string };
export type About = { type: string | null; does: string | null; target: string | null; url: string | null };
/** What the FDA label says the drug is for: the first use in short, and the wording it came from. */
export type Label = { first: string; full: string; route: string | null; date: string; url: string };
/** Approved brands the site already knows, by brand and by generic name. */
export type Known = Map<string, Approved & { url: string | null }>;
export const plainKey = (s: string) => s.toLowerCase().replace(/-[a-z]{4}$/, "").replace(/[^a-z0-9]/g, "");
export type Live = { mode: Mode; q: string; /** Other wording searched for the same disease. */ also: string[]; counts: Record<Mode, number>; about: About | null; /** Drug type and target, still on its way: the page never waits for it. */ more: Promise<About | null>; label: Label | null; /** The FDA page for an approval its drug files leave out. */ page: string | null; sponsors: string[]; approved: Approved[]; found: Found[]; capped: boolean; fdaDown: boolean };

const CT = "https://clinicaltrials.gov/api/v2/studies", FDA = "https://api.fda.gov/drug";
const LIVE = "RECRUITING|ACTIVE_NOT_RECRUITING|NOT_YET_RECRUITING|ENROLLING_BY_INVITATION";
const FILTER = "AREA[Phase](PHASE2 OR PHASE3) AND AREA[LeadSponsorClass]INDUSTRY";
const clean = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/["\\()[\]:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
/** Gives up after 25 seconds, so a stalled database shows "Try again" instead of loading forever. */
async function get(url: string, signal?: AbortSignal) {
  const c = new AbortController(), stop = () => c.abort(), t = setTimeout(stop, 25000);
  if (signal?.aborted) stop(); signal?.addEventListener("abort", stop);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (r.status === 404) return null; // openFDA answers 404 for "no matches"
    if (!r.ok) throw new Error(`${new URL(url).hostname} answered ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); signal?.removeEventListener("abort", stop); }
}
const ALSO: Record<string, string[]> = alsoOf.names;
/** Diseases named after people. Many labels write "Crohn’s" with a curly apostrophe, which the FDA's search can't match, so look for the start of the word. */
const NAMED = /^(alzheimer|crohn|parkinson|huntington|hodgkin|graves|fabry|gaucher|cushing|wilson|pompe)(?:'?s)?(?: disease| syndrome| lymphoma)?$/i;
const onLabel = (t: string) => { const n = t.match(NAMED)?.[1]; return `indications_and_usage:${n ? `${n.toLowerCase()}*` : `"${t}"`}`; };
const mentions = (text: string, t: string) => new RegExp(`\\b${(t.match(NAMED)?.[1] ?? t).replace(/[^a-z0-9]+/gi, "[^a-z0-9]+")}${NAMED.test(t) ? "" : "\\b"}`, "i").test(text.replace(/limitations? of use.*$/is, ""));
/** Trials file Parkinson's under "Parkinson disease", so ask for both. Short forms such as "RA" also match unrelated words, so only their full names are searched. */
const inTrials = (q: string, also?: string[]) => { const n = q.match(NAMED)?.[1], all = also ? [...(q.length > 4 ? [q] : []), ...also] : n && !/hodgkin/i.test(n) ? [q, `${n} ${/cushing/i.test(n) ? "syndrome" : "disease"}`] : [q]; return all.length > 1 ? [...new Set(all.map((x) => x.toLowerCase()))].map((x) => `(${x})`).join(" OR ") : all[0]; };
const ct = (field: "cond" | "intr", q: string, extra: Record<string, string>) => `${CT}?${new URLSearchParams({ [`query.${field}`]: q, "filter.advanced": FILTER, "filter.overallStatus": LIVE, ...extra })}`;

const SKIP = /placebo|sham|vehicle|saline|standard of care|usual care|best supportive|background|rescue|dummy|matching|comparator|vaccine administration|questionnaire|biospecimen|acetaminophen|paracetamol|diphenhydramine/i;
/** "Drug X 200 mg SC Q2W" and "Drug X" are one entry. */
export function tidy(s: string) {
  return s.replace(/[®™]/g, "").replace(/\([^)]*\)/g, " ").replace(/\b\d+([.,]\d+)?\s?(mg|mcg|µg|μg|g|ml|iu|%|units?)\b.*$/i, "").replace(/\b(dose|arm|cohort|group|part|regimen)\b.*$/i, "")
    .replace(/\b(oral|tablets?|capsules?|injections?|injectable|solution|subcutaneous|intravenous|infusion|sc|iv|low|high|medium|monotherapy|film-coated|for|inhaler|cream|ointment)\b/gi, " ").replace(/\s+/g, " ").replace(/^[\s,;:/+-]+|[\s,;:/+-]+$/g, "").trim();
}
const title = (s: string) => s.toLowerCase().replace(/(^|[\s-])[a-z]/g, (x) => x.toUpperCase());
const firm = (s: string) => s.replace(/,? (Inc|Ltd|LLC|LP|Co|Corp|Corporation|Limited|GmbH|S\.?A\.?|A\/S|AG|PLC|and Company|Pharmaceuticals|Incorporated|Dohme LLC)\b\.?/gi, "").replace(/[\s,.]+$/, "");
type Study = { protocolSection: { identificationModule: { nctId: string }; statusModule: { primaryCompletionDateStruct?: { date: string } }; sponsorCollaboratorsModule: { leadSponsor: { name: string } }; designModule: { phases?: string[] }; conditionsModule?: { conditions?: string[] }; armsInterventionsModule?: { interventions?: { type: string; name: string; otherNames?: string[] }[] } } };

export function group(studies: Study[], mode: Mode, today: string): Found[] {
  const m = new Map<string, Found & { sponsors: Map<string, number> }>();
  for (const { protocolSection: s } of studies) {
    const names = mode === "drug" ? (s.conditionsModule?.conditions ?? []).map((c) => c.replace(/\s*\([^)]*\)/g, "").trim()) : (s.armsInterventionsModule?.interventions ?? []).filter((i) => /DRUG|BIOLOGICAL|GENETIC|COMBINATION/.test(i.type) && !SKIP.test(i.name)).map((i) => tidy(i.name));
    const phase = s.designModule.phases?.includes("PHASE3") ? "Phase 3" : "Phase 2", date = s.statusModule.primaryCompletionDateStruct?.date ?? null, who = firm(s.sponsorCollaboratorsModule.leadSponsor.name);
    for (const n of new Set(names)) {
      if (n.length < 3 || /^[\d,.\s]+\s\S/.test(n)) continue;
      const k = n.toLowerCase().replace(/[^a-z0-9]/g, ""), e = m.get(k) ?? { name: n, company: who, phase, trials: 0, next: null, nct: s.identificationModule.nctId, sponsors: new Map() };
      e.trials++; e.sponsors.set(who, (e.sponsors.get(who) ?? 0) + 1);
      if (phase === "Phase 3") e.phase = phase;
      if (date && date >= today.slice(0, date.length) && (!e.next || date < e.next)) { e.next = date; e.nct = s.identificationModule.nctId; }
      m.set(k, e);
    }
  }
  return [...m.values()].map(({ sponsors, ...e }) => ({ ...e, company: [...sponsors].sort((a, b) => b[1] - a[1])[0][0] + (sponsors.size > 1 ? ` and ${sponsors.size - 1} more` : "") }))
    .sort((a, b) => b.phase.localeCompare(a.phase) || b.trials - a.trials || a.name.localeCompare(b.name));
}

/** The FDA lists legal names in capitals. Use the name people know. */
const KNOWN: [RegExp, string][] = [[/glaxo|^gsk|viiv/i, "GSK"], [/^merck|organon.*merck/i, "Merck"], [/janssen|johnson/i, "J&J"], [/genentech|roche/i, "Roche/Genentech"], [/lilly/i, "Eli Lilly"], [/^novo\b/i, "Novo Nordisk"], [/^novartis/i, "Novartis"], [/abbvie/i, "AbbVie"], [/bristol/i, "Bristol Myers Squibb"], [/astrazeneca/i, "AstraZeneca"], [/sanofi/i, "Sanofi"], [/^ucb/i, "UCB"]];
const maker = (s: string) => KNOWN.find(([r]) => r.test(s))?.[1] ?? firm(title(s));
type App = { sponsor_name: string; openfda?: { generic_name?: string[]; brand_name?: string[]; manufacturer_name?: string[] }; products?: { brand_name: string; active_ingredients?: { name: string }[] }[]; submissions?: { submission_type: string; submission_status: string; submission_status_date: string }[] };
async function approvals(q: string, also: string[] | undefined, mode: Mode, book: Known, signal?: AbortSignal): Promise<Approved[]> {
  const rx = "(openfda.application_number:NDA* OR openfda.application_number:BLA*)";
  const what = mode === "disease" ? `(${(also ?? [q]).map(onLabel).join(" OR ")})` : `(openfda.generic_name:"${q}" OR openfda.brand_name:"${q}" OR openfda.substance_name:"${q}")`;
  // Match on application number, so each brand is tied to its own label.
  const c = await get(`${FDA}/label.json?search=${encodeURIComponent(`${what} AND ${rx}`)}&count=openfda.application_number.exact&limit=500`, signal);
  const ids = ((c?.results ?? []) as { term: string }[]).map((x) => x.term).filter((x) => /^(NDA|BLA)\d+$/.test(x));
  const batches = Array.from({ length: Math.ceil(ids.length / 80) }, (_, i) => ids.slice(i * 80, i * 80 + 80));
  const got = await Promise.all(batches.map((b) => get(`${FDA}/drugsfda.json?limit=100&search=${encodeURIComponent(`application_number:(${b.join(" OR ")})`)}`, signal)));
  // The approvals file is fresher than the label file, so drug searches read it directly too.
  if (mode === "drug") got.push(await get(`${FDA}/drugsfda.json?limit=100&search=${encodeURIComponent(`(products.active_ingredients.name:"${q}" OR products.brand_name:"${q}") AND (application_number:NDA* OR application_number:BLA*)`)}`, signal));
  // Cell therapies, gene therapies and blood products have a label but no entry in the approvals file. Take their names from the label.
  const seen = new Set(got.flatMap((g) => ((g?.results ?? []) as { application_number: string }[]).map((x) => x.application_number))), left = ids.filter((x) => x.startsWith("BLA") && !seen.has(x)).slice(0, 80);
  const extra = left.length ? (((await get(`${FDA}/label.json?search=${encodeURIComponent(`openfda.application_number:(${left.join(" OR ")})`)}&count=openfda.brand_name.exact&limit=200`, signal))?.results ?? []) as { term: string }[]) : [];
  const m = new Map<string, Approved>();
  // The site keeps the labels the FDA's search leaves out, such as vaccines and Ozempic. Check those for the disease too.
  if (mode === "disease") {
    const hits = Object.entries(await kept()).filter(([, l]) => (also ?? [q]).some((t) => mentions(l.full, t))).map(([k]) => k), ask = hits.filter((k) => !book.has(plainKey(k)));
    for (const k of hits) { const b = book.get(plainKey(k)); if (b) m.set(b.brand.toLowerCase(), { generic: b.generic, brand: b.brand, company: b.company, date: b.date }); }
    if (ask.length) got.push(await get(`${FDA}/drugsfda.json?limit=100&search=${encodeURIComponent(`products.brand_name:(${ask.map((k) => `"${k}"`).join(" OR ")}) AND (application_number:NDA* OR application_number:BLA*)`)}`, signal));
  }
  for (const { term } of extra) { const b = book.get(plainKey(term)); if (b) m.set(b.brand.toLowerCase(), { generic: b.generic, brand: b.brand, company: b.company, date: b.date }); }
  for (const a of got.flatMap((g) => (g?.results ?? []) as App[])) {
    const brand = a.products?.[0]?.brand_name ?? a.openfda?.brand_name?.[0]; if (!brand) continue;
    const generic = (a.openfda?.generic_name?.[0] ?? a.products?.[0]?.active_ingredients?.map((x) => x.name).join(" and ") ?? "").toLowerCase();
    const date = (a.submissions ?? []).filter((s) => s.submission_type === "ORIG" && s.submission_status === "AP").map((s) => s.submission_status_date).sort()[0] ?? null;
    const k = brand.toLowerCase(), e = m.get(k);
    if (!e || (date && (!e.date || date < e.date))) m.set(k, { generic, brand: title(brand), company: maker(a.sponsor_name), date });
  }
  return [...m.values()].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

const ROUTE: Record<string, string> = { ORAL: "Pill or liquid by mouth", SUBCUTANEOUS: "Injection under the skin", INTRAVENOUS: "Into a vein", INTRAMUSCULAR: "Injection into a muscle", TOPICAL: "On the skin", OPHTHALMIC: "Eye drops or ointment", INTRAVITREAL: "Injection into the eye", "RESPIRATORY (INHALATION)": "Inhaled", NASAL: "Nasal spray" };
/** Vaccines, cell therapies and a few others, such as Ozempic, that the FDA's label search can't find by name. */
type Kept = Record<string, { full: string; date: string; url: string; route: string | null }>;
const kept = async () => (await import("@/data/generated/uses.json")).default as Kept;
async function stored(brand: string): Promise<Label | null> {
  const all = await kept(), l = all[brand.toLowerCase()];
  return l ? { first: brief(l.full) ?? l.full, full: l.full.slice(0, 700) + (l.full.length > 700 ? "…" : ""), route: l.route ? ROUTE[l.route] ?? title(l.route) : null, date: l.date, url: l.url } : null;
}
/** The approved use, straight from the current FDA label. */
async function label(brand: string, signal?: AbortSignal): Promise<Label | null> {
  const j = await get(`${FDA}/label.json?limit=5&sort=effective_time:desc&search=${encodeURIComponent(`openfda.brand_name:"${brand}" AND (openfda.application_number:NDA* OR openfda.application_number:BLA*)`)}`, signal);
  const all = (j?.results ?? []) as { set_id: string; effective_time: string; indications_and_usage?: string[]; openfda?: { brand_name?: string[]; route?: string[] } }[];
  const l = all.find((x) => x.openfda?.brand_name?.some((b) => b.toLowerCase() === brand.toLowerCase()) && x.indications_and_usage?.[0]); if (!l) return null;
  const full = l.indications_and_usage![0].replace(/\u2011/g, "-").replace(/\s+/g, " ").replace(/^\s*(1\s+)?INDICATIONS (AND|&) USAGE\s*/i, "").trim();
  const first = brief(full) ?? full;
  const r = [...new Set((l.openfda?.route ?? []).map((x) => ROUTE[x] ?? title(x)))].join(", ");
  return { first, full: full.slice(0, 700) + (full.length > 700 ? "…" : ""), route: r || null, date: l.effective_time, url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${l.set_id}` };
}

const TYPE: Record<string, string> = { "Small molecule": "Small molecule", Antibody: "Antibody", Protein: "Protein medicine", Oligonucleotide: "RNA or DNA medicine", Cell: "Cell therapy", Gene: "Gene therapy", "Antibody drug conjugate": "Antibody carrying a drug" };
/** "Interleukin-23 inhibitor" becomes "blocks Interleukin-23". Anything less clear stays as ChEMBL words it. */
export function act(s: string | null | undefined) {
  const m = s?.match(/^(.{3,70}?) (inhibitor|antagonist|blocker|agonist|activator|opener|binding agent|cross-linking agent|degrader)$/i); if (!m) return null;
  return `${/^(agonist|activator|opener)$/i.test(m[2]) ? "activates" : /agent/i.test(m[2]) ? "binds" : /degrader/i.test(m[2]) ? "breaks down" : "blocks"} ${/receptor/i.test(m[1]) ? "the " : ""}${m[1].replace(/^[A-Z](?=[a-z]{2})/, (x) => x.toLowerCase())}`;
}
/** Drug type and target from ChEMBL, a free public database. Many code-named drugs aren't in it. */
async function about(q: string, signal?: AbortSignal): Promise<About | null> {
  const api = "https://www.ebi.ac.uk/chembl/api/data", ms = (await get(`${api}/molecule.json?${new URLSearchParams({ molecule_synonyms__molecule_synonym__iexact: q, limit: "5", only: "molecule_chembl_id,molecule_type,max_phase,usan_stem_definition" })}`, signal))?.molecules as { molecule_chembl_id: string; molecule_type: string; max_phase: string | null; usan_stem_definition: string | null }[] | undefined;
  const m = ms?.sort((a, b) => +(b.max_phase ?? 0) - +(a.max_phase ?? 0))[0];
  if (!m) return null;
  const k = (await get(`${api}/mechanism.json?molecule_chembl_id=${m.molecule_chembl_id}&limit=5&only=mechanism_of_action`, signal))?.mechanisms as { mechanism_of_action: string | null }[] | undefined;
  // For an antibody carrying a drug, name what the antibody finds, not what its payload blocks.
  const all = (k ?? []).map((x) => x.mechanism_of_action).filter((x) => x !== null), hit = m.molecule_type === "Antibody drug conjugate" ? all.find((x) => !/tubulin|topoisomerase|DNA/i.test(x)) : all[0];
  return { type: m.molecule_type === "Protein" && /^peptide/i.test(m.usan_stem_definition ?? "") ? "Peptide" : TYPE[m.molecule_type] ?? null, does: act(hit), target: hit ?? null, url: `https://www.ebi.ac.uk/chembl/explore/compound/${m.molecule_chembl_id}` };
}
/** Companies running the most trials, busiest first. */
function busiest(studies: Study[]) {
  const n = new Map<string, number>();
  for (const { protocolSection: s } of studies) { const w = firm(s.sponsorCollaboratorsModule.leadSponsor.name); n.set(w, (n.get(w) ?? 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1]).map(([w]) => w);
}

/** Short names the trial counts get wrong. */
const SURE: Record<string, Mode> = { ms: "disease", "factor viii": "drug" };
export async function lookup(raw: string, want: Mode | null, today: string, signal?: AbortSignal, book: Known = new Map()): Promise<Live> {
  const q = clean(raw), also = ALSO[q.toLowerCase()], count = async (areas: string[]) => (await get(`${CT}?${new URLSearchParams({ "query.term": areas.map((a) => `AREA[${a}]"${q}"`).join(" OR "), "filter.advanced": "AREA[Phase](PHASE2 OR PHASE3)", countTotal: "true", pageSize: "1", fields: "NCTId" })}`, signal))?.totalCount ?? 0;
  // Is the search a condition name or an intervention name? A tie means a drug.
  const sure = want ?? SURE[q.toLowerCase()] ?? (also ? "disease" : null), [disease, drug] = sure ? [0, 0] : await Promise.all([count(["Condition"]), count(["InterventionName", "InterventionOtherName"])]);
  const mode = sure ?? (disease > drug ? "disease" : "drug");
  const studies: Study[] = []; let tok: string | undefined, pages = 0, fdaDown = false;
  const pull = async (term: string) => { do {
    const j = await get(ct(mode === "drug" ? "intr" : "cond", term, { pageSize: "1000", fields: "NCTId,PrimaryCompletionDate,LeadSponsorName,Phase,Condition,InterventionType,InterventionName", ...(tok ? { pageToken: tok } : {}) }), signal);
    studies.push(...(j?.studies ?? [])); tok = j?.nextPageToken;
  } while (tok && ++pages < 3); };
  const down = (e: unknown) => { if (signal?.aborted) throw e; fdaDown = true; return [] as Approved[]; };
  let approved: Approved[], more: Promise<About | null> = Promise.resolve(null), tag: Label | null = null;
  if (mode === "disease") [approved] = await Promise.all([approvals(q, also, mode, book, signal).catch(down), pull(inTrials(q, also))]);
  else {
    // Trials and ChEMBL usually file a brand under its scientific name, so once that name is known, look there too.
    // ChEMBL can take 20 seconds, so it fills in later and never holds up the page.
    const kind = about(q, signal).catch(() => null), trials = pull(q);
    trials.catch(() => {});
    approved = await approvals(q, undefined, mode, book, signal).catch(down);
    // Vaccines and the newest cell therapies aren't in the FDA's search files at all, so the site's own list fills in.
    const mine = book.get(plainKey(q));
    if (mine && !approved.some((a) => plainKey(a.brand) === plainKey(mine.brand))) approved = [{ generic: mine.generic, brand: mine.brand, company: mine.company, date: mine.date }, ...approved];
    const own = approved.find((a) => a.brand.toLowerCase() === q.toLowerCase()), g = own?.generic.replace(/-[a-z]{4}$/, "") ?? "", one = g.length > 4 && !/ and |,|;/.test(g) && g !== q.toLowerCase() ? clean(g) : null;
    const first = own ?? [...approved].filter((a) => a.date).sort((a, b) => a.date!.localeCompare(b.date!))[0] ?? approved[0];
    const second = one ? about(one, signal).catch(() => null) : null;
    more = kind.then(async (x) => (x?.target ? x : (await second) ?? x));
    [tag] = await Promise.all([first ? label(first.brand, signal).catch(() => null).then((l) => l ?? stored(first.brand)) : null, trials]);
    if (one) {
      tok = undefined; pages = 0;
      await pull(one);
      const seen = new Set<string>(), once = studies.filter(({ protocolSection: { identificationModule: { nctId } } }) => !seen.has(nctId) && seen.add(nctId));
      studies.splice(0, studies.length, ...once);
    }
  }
  return { mode, q, also: mode === "disease" ? (also ?? []).filter((x) => x.toLowerCase() !== q.toLowerCase()) : [], counts: { disease, drug }, about: null, more, label: tag, page: mode === "drug" ? book.get(plainKey(q))?.url ?? null : null, sponsors: busiest(studies), approved, found: group(studies, mode, today), capped: !!tok, fdaDown };
}
/** True when a trial drug is already on the approved list for the same search. */
export function known(name: string, approved: Approved[]) {
  const n = name.toLowerCase();
  return approved.some((a) => n === a.brand.toLowerCase() || a.generic.replace(/-[a-z]{4}$/, "").split(/ and |, /).some((g) => g.length > 4 && (n === g || g.startsWith(`${n} `) || n.startsWith(`${g} `))));
}
