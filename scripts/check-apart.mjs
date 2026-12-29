// "Differentiator": every tracked drug has a short line, and each claim points at words that are really in the FDA label.
import { readFile } from "node:fs/promises";
const j = async (p) => JSON.parse(await readFile(new URL(`../data/${p}`, import.meta.url), "utf8"));
const [apart, drugs, labels] = await Promise.all([j("apart.json"), j("drugs.json"), j("generated/labels.json")]), errs = [];
const PART = { mech: "mechanismText", dose: "dosageText", use: "indicationsText", box: "boxedWarningText", desc: "descriptionText", study: "studiesText" }, MAX = { line: 112, how: 160, limit: 112 }, flat = (s) => (s ?? "").replace(/\s+/g, " ").toLowerCase();
for (const d of drugs) {
  const a = apart.drugs[d.id]; if (!a) { errs.push(`${d.id}: no line`); continue; }
  for (const [f, n] of Object.entries(MAX)) if (!a[f] || a[f].length > n) errs.push(`${d.id}: ${f} is missing or over ${n} characters`);
  // Another drug named in the text carries its company in parentheses, unless that company is already in the sentence.
  for (const f of Object.keys(MAX)) for (const o of drugs) { const n = o.brand ?? o.generic, own = o.company.split(" / ")[0]; if (o.id !== d.id && new RegExp(`\\b${n}\\b(?! \\()`, "i").test(a[f] ?? "") && !a[f].includes(own)) errs.push(`${d.id}: ${f} names ${n} without its company`); }
  if (!a.cites?.length) errs.push(`${d.id}: no source`);
  for (const c of a.cites ?? []) {
    if (c.url) { if (!/^https:\/\//.test(c.url) || !c.source || !c.quote) errs.push(`${d.id}: a source needs a name, link and quote`); continue; }
    if (!labels[c.label]) { errs.push(`${d.id}: no label for ${c.label}`); continue; }
    const t = flat(labels[c.label][PART[c.part]]);
    if (c.not ? t.includes(c.not.toLowerCase()) : c.quote === null ? t : !t.includes(flat(c.quote))) errs.push(`${d.id}: ${c.label}'s label no longer matches "${c.not ? `no ${c.not}` : c.quote ?? "no boxed warning"}"`);
  }
}
errs.forEach((e) => console.log("PROBLEM", e));
console.log(`${Object.keys(apart.drugs).length} "Differentiator" lines checked, ${errs.length} problems`);
process.exit(errs.length ? 1 : 0);
