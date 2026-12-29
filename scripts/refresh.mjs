// Pulls trials (ClinicalTrials.gov) and labels (openFDA) for data/drugs.json.
import { readFile, writeFile } from "node:fs/promises";
const root = new URL("../", import.meta.url);
const every = JSON.parse(await readFile(new URL("data/drugs.json", root)));
// "npm run refresh -- --only=trikafta,kalydeco" updates just those drugs and leaves the rest as they were.
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(","), drugs = only ? every.filter((d) => only.includes(d.id)) : every;
const old = async (f) => only ? JSON.parse(await readFile(new URL(`data/generated/${f}`, root)).catch(() => "{}")) : {};
const COND = { pso: "psoriasis", uc: "ulcerative colitis", cd: "Crohn disease", cf: "cystic fibrosis" };

async function getJSON(url, { allow404 = false } = {}) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (r.status === 404 && allow404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (i >= 3) throw new Error(`${e.message} for ${url}`);
      await new Promise((s) => setTimeout(s, 1000 * 2 ** i));
    }
  }
}
// Small worker pool: quick, without hammering free public APIs.
async function pool(items, n, fn) {
  const q = [...items.entries()], out = [];
  await Promise.all(Array.from({ length: n }, async () => {
    for (let e; (e = q.shift()); ) out[e[0]] = await fn(e[1]);
  }));
  return out;
}

async function label(d) {
  if (!d.label) return null;
  const brand = d.labelBrand ?? d.brand;
  const s = d.setId ? `set_id:"${d.setId}"` : `openfda.generic_name:"${d.label}"` + (brand ? ` AND openfda.brand_name:"${brand}"` : "");
  const j = await getJSON(`https://api.fda.gov/drug/label.json?limit=20&search=${encodeURIComponent(s)}`, { allow404: true });
  if (!j) return null;
  // Prefer the brand owner's own label over repackagers, then the newest.
  const own = (r) => (d.labelMaker && r.openfda?.manufacturer_name?.[0]?.includes(d.labelMaker) ? 1 : 0);
  const r = j.results.sort((a, b) => own(b) - own(a) || b.effective_time.localeCompare(a.effective_time))[0];
  const app = r.openfda?.application_number?.[0];
  // A brand can hold several applications (e.g. IV and SC); first approval is the earliest.
  const a = await getJSON(`https://api.fda.gov/drug/drugsfda.json?limit=20&search=${encodeURIComponent(`products.brand_name:"${brand}"`)}`, { allow404: true });
  const orig = (a?.results ?? []).flatMap((x) => (x.submissions ?? []).filter((y) => y.submission_type === "ORIG" && y.submission_status === "AP"))
    .sort((x, y) => x.submission_status_date.localeCompare(y.submission_status_date))[0];
  const similar = brand ? await biosimilars(d, brand, (a?.results ?? []).map((x) => x.application_number)) : [];
  const t = (k) => r[k]?.join("\n") ?? null;
  return {
    setId: r.set_id, url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${r.set_id}`,
    effective: r.effective_time, manufacturer: r.openfda?.manufacturer_name?.[0] ?? d.company, application: app,
    firstApproval: orig?.submission_status_date ?? null, biosimilars: similar,
    indicationsText: t("indications_and_usage"), boxedWarningText: t("boxed_warning"),
    dosageText: t("dosage_and_administration"), warningsText: t("warnings_and_cautions"), studiesText: t("clinical_studies"), descriptionText: t("description")?.slice(0, 1200) ?? null, mechanismText: t("mechanism_of_action")?.replace(/\s+/g, " ").slice(0, 2500) ?? null,
  };
}

// Other makers' labels for the same biologic: distinct 4-letter suffix, or application number if unsuffixed.
async function biosimilars(d, brand, ownApps) {
  if (!/antibody|protein/i.test(d.modality)) return [];
  const j = await getJSON(`https://api.fda.gov/drug/label.json?limit=100&search=${encodeURIComponent(`openfda.generic_name:"${d.label}" AND openfda.application_number:BLA*`)}`, { allow404: true });
  const rs = (j?.results ?? []).map((r) => ({ g: r.openfda.generic_name[0].toLowerCase(), b: r.openfda.brand_name[0], a: r.openfda.application_number[0] }));
  // Skip the brand's own applications (including its unbranded copies) and drugs approved as new, not as biosimilars.
  const NOT_BIOSIMILAR = new Set(["BLA761358"]); // Zymfentra
  const own = new Set([...ownApps, ...rs.filter((r) => r.b.toLowerCase().includes(brand.toLowerCase())).map((r) => r.a)]);
  const out = new Map();
  for (const r of rs) if (!own.has(r.a) && !NOT_BIOSIMILAR.has(r.a)) {
    const unbranded = r.b.toLowerCase().startsWith(d.label.toLowerCase());
    if (!out.has(r.a) || !unbranded) out.set(r.a, { name: r.b, generic: r.g, application: r.a });
  }
  return [...out.values()];
}

async function trials({ d, ind }) {
  const p = new URLSearchParams({
    "query.cond": COND[ind], "query.intr": d.terms.map((t) => `"${t}"`).join(" OR "),
    "filter.advanced": "AREA[Phase](PHASE2 OR PHASE3)", pageSize: "1000",
    fields: "NCTId,BriefTitle,Acronym,Phase,OverallStatus,StartDate,PrimaryCompletionDate,LeadSponsorName,LeadSponsorClass,EnrollmentCount,Condition,HasResults",
  });
  const out = [];
  for (let tok; ; ) {
    if (tok) p.set("pageToken", tok);
    const j = await getJSON(`https://clinicaltrials.gov/api/v2/studies?${p}`);
    for (const { protocolSection: s, hasResults } of j.studies) out.push({
      nct: s.identificationModule.nctId, title: s.identificationModule.briefTitle, acronym: s.identificationModule.acronym ?? null,
      phase: s.designModule.phases.includes("PHASE3") ? 3 : 2, status: s.statusModule.overallStatus,
      start: s.statusModule.startDateStruct?.date ?? null, completion: s.statusModule.primaryCompletionDateStruct?.date ?? null,
      sponsor: s.sponsorCollaboratorsModule.leadSponsor.name, sponsorClass: s.sponsorCollaboratorsModule.leadSponsor.class,
      enrollment: s.designModule.enrollmentInfo?.count ?? null, conditions: s.conditionsModule?.conditions ?? [], hasResults: !!hasResults,
    });
    tok = j.nextPageToken;
    if (!tok) return [`${d.id}:${ind}`, out];
  }
}

const pairs = drugs.flatMap((d) => d.indications.map((ind) => ({ d, ind })));
const [L, T] = await Promise.all([
  pool(drugs, 5, async (d) => [d.id, await label(d)]),
  pool(pairs, 5, trials),
]);
// Size and design of the trials behind each result shown.
const shown = Object.values(JSON.parse(await readFile(new URL("data/rows.json", root)))).map((r) => r.efficacy?.nct).filter(Boolean);
const F = await getJSON(`https://clinicaltrials.gov/api/v2/studies?${new URLSearchParams({ "filter.ids": [...new Set(shown)].join(","), pageSize: "200" })}`);
const facts = Object.fromEntries(F.studies.map(({ protocolSection: s }) => [s.identificationModule.nctId, {
  n: s.designModule.enrollmentInfo?.count ?? null, planned: s.designModule.enrollmentInfo?.type === "ESTIMATED",
  randomized: s.designModule.designInfo?.allocation === "RANDOMIZED", blinded: !["NONE", undefined].includes(s.designModule.designInfo?.maskingInfo?.masking),
  countries: new Set((s.contactsLocationsModule?.locations ?? []).map((l) => l.country)).size, sponsor: s.sponsorCollaboratorsModule.leadSponsor.name,
}]));
const w = (f, o) => writeFile(new URL(`data/generated/${f}`, root), JSON.stringify(o, null, 1) + "\n");
await w("labels.json", { ...await old("labels.json"), ...Object.fromEntries(L) });
await w("trials.json", { ...await old("trials.json"), ...Object.fromEntries(T) });
await w("facts.json", { ...await old("facts.json"), ...facts });
if (!only) await w("meta.json", { refreshed: new Date().toLocaleDateString("en-CA") });
// Other companies' drugs worth watching, hand-picked in data/watch.json: when each trial reads out.
const watch = Object.values(JSON.parse(await readFile(new URL("data/watch.json", root)))).flat().map((x) => x.nct);
const W = await getJSON(`https://clinicaltrials.gov/api/v2/studies?${new URLSearchParams({ "filter.ids": watch.join(","), pageSize: "100", fields: "NCTId,PrimaryCompletionDate,OverallStatus,LeadSponsorName" })}`);
await w("watch.json", Object.fromEntries(W.studies.map(({ protocolSection: s }) => [s.identificationModule.nctId, { date: s.statusModule.primaryCompletionDateStruct?.date ?? null, status: s.statusModule.overallStatus, sponsor: s.sponsorCollaboratorsModule.leadSponsor.name }])));
for (const [id, l] of L) console.log(id.padEnd(15), l ? `${l.manufacturer} | label ${l.effective} | first approval ${l.firstApproval} | boxed ${!!l.boxedWarningText} | studies ${l.studiesText?.length}` : "NO US LABEL");
for (const [k, t] of T) console.log(k.padEnd(20), `${t.length} trials`);
