// The approved use shown on each drug page is complete, for the labels the FDA's search misses and for a few that were once cut short.
import { readFile } from "node:fs/promises";
import { brief, whole } from "../lib/wording.ts";
const j = async (p) => JSON.parse(await readFile(new URL(`../data/${p}`, import.meta.url), "utf8")), [uses, { companies }, labels] = await Promise.all([j("generated/uses.json"), j("generated/companies.json"), j("generated/labels.json")]), errs = [];
for (const [n, v] of Object.entries(uses)) {
  if (!whole(brief(v.full))) errs.push(`${n}: its approved use looks cut short: "${brief(v.full)}"`);
  if (!/^\d{8}$/.test(v.date ?? "") || !/^https:\/\/(dailymed\.nlm\.nih|www\.fda)\.gov\//.test(v.url)) errs.push(`${n}: needs a date and an NIH or FDA link`);
}
// Every product whose page is not a DailyMed label must have a stored use.
for (const v of Object.values(companies)) for (const p of v.products) if (!p.url.includes("setid=") && !uses[p.name.toLowerCase()]) errs.push(`${p.name}: no approved use. Run node scripts/uses.mjs`);
const MUST = { casgevy: ["sickle cell", "thalassemia"], ozempic: ["diabetes", "cardiovascular"], wegovy: ["weight"], breztri: ["COPD", "asthma"], kymriah: ["leukemia", "large B-cell lymphoma"], hyqvia: ["Immunodeficiency", "polyneuropathy"], shingrix: ["shingles"], zenddmya: ["multiple myeloma"] };
for (const [n, l] of Object.entries(MUST)) for (const w of l) if (!uses[n] || !brief(uses[n].full)?.toLowerCase().includes(w.toLowerCase())) errs.push(`${n}: doesn't mention ${w}`);
// Real label layouts that once came out empty or half finished.
const SAID = [["LEXA is indicated for the treatment of: • major depressive disorder (MDD) in adults [see Clinical Studies ( 14.1 )] • generalized anxiety disorder (GAD) in adults ( 1.2 ). LEXA is an SSRI indicated for MDD.", "Treatment of major depressive disorder (MDD) in adults; generalized anxiety disorder (GAD) in adults"], ["TESTRA is indicated for: TESTRA is a blocker indicated for the treatment of plaque psoriasis in adults", "Treatment of plaque psoriasis in adults"]];
for (const [f, want] of SAID) { const got = brief(f); if (!whole(got) || got.replace(" and generalized", "; generalized") !== want) errs.push(`Wording test: got "${got}", wanted "${want}"`); }
errs.forEach((e) => console.log("PROBLEM", e));
console.log(`${Object.keys(uses).length} stored approved uses checked, ${errs.length} problems`);
process.exit(errs.length ? 1 : 0);
