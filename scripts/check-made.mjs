// Opening lines: every reviewed drug has one, it's short, and its composition matches the FDA label's own description.
import { readFile } from "node:fs/promises";
const j = async (p) => JSON.parse(await readFile(new URL(`../data/${p}`, import.meta.url), "utf8"));
const [made, drugs, labels] = await Promise.all([j("made.json"), j("drugs.json"), j("generated/labels.json")]), errs = [];
const flat = (s) => (s ?? "").replace(/\s+/g, " "), MAX = 80;
for (const d of drugs) {
  const m = made.drugs[d.id]; if (!m) { errs.push(`${d.id}: no opening line`); continue; }
  for (const f of ["does", "made"]) if ((m[f] ?? "").length > MAX) errs.push(`${d.id}: ${f} is over ${MAX} characters`);
  if (m.quote ? !flat(labels[d.id]?.descriptionText).includes(m.quote) : labels[d.id]) errs.push(`${d.id}: label description doesn't say "${m.quote}"`);
  const ig = m.made?.match(/IgG\d/)?.[0]; if (ig && !m.quote?.replace(/IgG (\d)/, "IgG$1").includes(ig)) errs.push(`${d.id}: ${ig} is not in its quote`);
}
for (const id of Object.keys(made.drugs)) if (!drugs.some((d) => d.id === id)) errs.push(`${id}: not a tracked drug`);
for (const [n, m] of Object.entries(made.others)) { if (!/^https:\/\//.test(m.url) || !m.source) errs.push(`${n}: no source`); for (const f of ["does", "made"]) if ((m[f] ?? "").length > MAX) errs.push(`${n}: ${f} is over ${MAX} characters`); }
errs.forEach((e) => console.log("PROBLEM", e));
console.log(`${drugs.length + Object.keys(made.others).length} opening lines checked, ${errs.length} problems`);
process.exit(errs.length ? 1 : 0);
