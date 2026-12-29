// Every approved drug needs a sales figure or a reason it has none, and a company's drugs can't outsell the company.
import { readFile } from "node:fs/promises";
const j = async (f) => JSON.parse(await readFile(new URL(`../data/${f}`, import.meta.url)));
const [rev, drugs, rows] = await Promise.all(["revenue.json", "drugs.json", "rows.json"].map(j)), errs = [], sum = {}, usSum = {};
for (const [n, c] of Object.entries(rev.companies)) if (!(c.total > 0) || !c.year || !c.source || !/^https:\/\//.test(c.url)) errs.push(`${n}: needs a total, year and source`);
for (const [k, s] of [...Object.entries(rev.drugs), ...rev.others.map((o) => [o.name, o])]) {
  const c = rev.companies[s.company];
  if (!c) { errs.push(`${k}: no company total for ${s.company}`); continue; }
  if (!(s.sales > 0 && s.sales < c.total)) errs.push(`${k}: sales must be below ${s.company}'s total`);
  if (s.us !== undefined && !(s.us > 0 && s.us <= s.sales * 1.02)) errs.push(`${k}: US sales can't be above worldwide sales`);
  if (s.us !== undefined && c.us !== undefined) usSum[s.company] = (usSum[s.company] ?? 0) + s.us;
  sum[s.company] = (sum[s.company] ?? 0) + s.sales;
}
for (const [n, t] of Object.entries(sum)) if (t > rev.companies[n].total * 1.001) errs.push(`${n}: drugs add up to more than the company's revenue`);
// A list that calls itself top sellers needs at least five, or a plain reason it is shorter.
for (const [n, c] of Object.entries(rev.companies)) { const k = [...Object.values(rev.drugs), ...rev.others].filter((s) => s.company === n).length; if (k < 5 && !c.gap && !c.short) errs.push(`${n}: only ${k} sellers and no reason given`); }
for (const [n, t] of Object.entries(usSum)) if (t > rev.companies[n].us * 1.001) errs.push(`${n}: US drug sales add up to more than its US total`);
for (const [i, o] of rev.others.entries()) if (rev.others.findIndex((x) => x.company === o.company && x.name === o.name) !== i) errs.push(`${o.name}: listed twice for ${o.company}`);
for (const d of drugs) {
  const s = rev.drugs[d.id];
  if (s && s.company !== d.company) errs.push(`${d.id}: company is ${d.company}, not ${s.company}`);
  if (d.indications.some((i) => rows[`${d.id}:${i}`].status === "Marketed") && !s && !rev.missing[d.id]) errs.push(`${d.id}: approved, but has no sales figure or reason`);
}
console.log(`${Object.keys(rev.drugs).length + rev.others.length} revenue shares checked, ${errs.length} problems`);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
