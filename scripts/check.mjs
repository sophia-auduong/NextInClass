// Data checks: every row is well formed, and every label-sourced number still matches the label text.
import { readFile } from "node:fs/promises";
const j = async (f) => JSON.parse(await readFile(new URL(`../data/${f}`, import.meta.url)));
const [drugs, rows, labels, trials, readouts, facts] = await Promise.all(["drugs.json", "rows.json", "generated/labels.json", "generated/trials.json", "readouts.json", "generated/facts.json"].map(j));
const LABEL = { pso: /plaque psoriasis/i, uc: /ulcerative colitis/i, cd: /crohn.s disease/i, cf: /cystic fibrosis/i };
const norm = (s) => s.replace(/\s+/g, " ");
/** About two lines in a card or on a phone. */
const MAX = 72;
const errs = [], keys = new Set();
let quotes = 0;
for (const d of drugs) for (const ind of d.indications) {
  const k = `${d.id}:${ind}`, r = rows[k], l = labels[d.id];
  keys.add(k);
  if (!r) { errs.push(`${k}: no curated row`); continue; }
  const onLabel = !!l && LABEL[ind].test(l.indicationsText);
  if (onLabel !== (r.status === "Marketed")) errs.push(`${k}: status "${r.status}" but ${onLabel ? "" : "not "}on the FDA label`);
  const e = r.efficacy;
  if (e?.source === "label") {
    quotes++;
    if (!norm(l.studiesText).includes(e.quote)) errs.push(`${k}: label no longer contains "${e.quote}"`);
    for (const m of e.more ?? []) if (!norm(l.studiesText).includes(m.quote)) errs.push(`${k}: label no longer contains "${m.quote}"`);
    if (e.kind === "points") { if (!(e.quote.match(/\d+(\.\d+)?/g) ?? []).map(Number).includes(e.drug)) errs.push(`${k}: ${e.drug} points is not in its quote`); }
    else { const nums = (e.quote.match(/\d+(\.\d+)?/g) ?? []).map((n) => Math.round(+n));
    for (const v of [e.drug, e.placebo]) if (!nums.includes(v)) errs.push(`${k}: ${v}% is not in its quote`); }
    if (e.nct && !norm(l.studiesText).replace(/NCT /g, "NCT").includes(e.nct) && !trials[k].some((t) => t.nct === e.nct)) errs.push(`${k}: ${e.nct} not in label or registry pull`);
  } else if (e && !/^https:/.test(e.source)) errs.push(`${k}: efficacy has no source`);
  for (const n of [r.catalyst?.nct, e?.source !== "label" && e?.nct]) if (n && !trials[k].some((t) => t.nct === n)) errs.push(`${k}: ${n} not in registry pull`);
  if (e?.nct && !facts[e.nct]) errs.push(`${k}: no trial facts for ${e.nct}`);
  if (r.catalyst?.text.length > MAX) errs.push(`${k}: milestone text is over two lines`);
  if (r.status !== "Marketed" && !r.catalyst) errs.push(`${k}: pipeline row without a catalyst`);
}
// Every pipeline row is explained, and any percentage in the explanation is one the row already shows.
for (const [k, r] of Object.entries(rows)) {
  const x = readouts.rows[k];
  if (r.status === "Marketed") { if (x) errs.push(`${k}: marketed row has a pipeline explanation`); continue; }
  if (!x?.line || !x.brand?.length || !x.careful?.length) { errs.push(`${k}: pipeline row without an explanation`); continue; }
  if (!r.efficacy !== !!x.testing) errs.push(`${k}: say what the trial tests only when there is no result`);
  if (r.efficacy && !x.who?.length) errs.push(`${k}: say who was in the trial`);
  const texts = [x.line, ...x.brand, ...x.careful, ...(x.who ?? []), x.testing ?? ""];
  // A company in parentheses after a drug name doesn’t count toward the limit.
  for (const s of texts) if (s.replace(/ \([^)]*\)/g, "").length > MAX || s.length > 120) errs.push(`${k}: ${s.length} characters is over two lines: "${s}"`);
  const ok = new Set([r.efficacy?.drug, r.efficacy?.placebo, ...(r.efficacy?.note?.match(/\d+(\.\d+)?(?=%)/g) ?? [])].map(String));
  for (const m of texts.join(" ").match(/\d+(\.\d+)?(?=%(?! (clearer|of skin)))/g) ?? []) if (!ok.has(m)) errs.push(`${k}: explanation says ${m}%, row doesn't`);
}
const watch = await j("watch.json"), seen = await j("generated/watch.json");
for (const x of Object.values(watch).flat()) if (!seen[x.nct]) errs.push(`${x.name}: ${x.nct} has no registry record; run npm run refresh`); else if (/COMPLETED|TERMINATED|WITHDRAWN|SUSPENDED/.test(seen[x.nct].status)) errs.push(`${x.name}: ${x.nct} is ${seen[x.nct].status.toLowerCase()}`);
for (const k of Object.keys(readouts.rows)) if (!rows[k]) errs.push(`${k}: explanation has no row`);
for (const k of Object.keys(rows)) if (!keys.has(k)) errs.push(`${k}: row has no matching drug`);
console.log(`${keys.size} rows, ${quotes} label figures checked, ${errs.length} problems`);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
