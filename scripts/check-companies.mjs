// Checks the company lists: every company has something to show, every area and link is valid, every reviewed drug has a company page.
import { readFile } from "node:fs/promises";
const read = async (f) => JSON.parse(await readFile(new URL(`../data/${f}`, import.meta.url)));
const [config, made, drugs] = await Promise.all(["companies.json", "generated/companies.json", "drugs.json"].map(read)), bad = [];
const areas = new Set(Object.keys(made.areas)), names = new Set(config.companies.map((c) => c.name)); let n = 0;
for (const c of config.companies) {
  const x = made.companies[c.name];
  if (!x || !(x.products.length + x.pipeline.length)) { bad.push(`${c.name}: nothing to show; run npm run refresh`); continue; }
  const seen = new Set();
  for (const p of x.products) {
    n++;
    if (seen.has(p.name)) bad.push(`${c.name}: ${p.name} is listed twice`); seen.add(p.name);
    if (!p.areas.length || p.areas.some((a) => !areas.has(a))) bad.push(`${c.name}: ${p.name} has an unknown area`);
    if (!/^https:\/\/(dailymed\.nlm\.nih\.gov|www\.fda\.gov)\//.test(p.url)) bad.push(`${c.name}: ${p.name} has no FDA source`);
    if (p.approved && !/^(19|20)\d{6}$/.test(p.approved)) bad.push(`${c.name}: ${p.name} has a bad approval date`);
  }
  for (const p of x.pipeline) {
    n++;
    if (!areas.has(p.area)) bad.push(`${c.name}: ${p.name} has an unknown area`);
    if (![2, 3].includes(p.phase)) bad.push(`${c.name}: ${p.name} has a bad phase`);
    if (!/^NCT\d{8}$/.test(p.nct)) bad.push(`${c.name}: ${p.name} has no trial record`);
  }
  for (const b of Object.keys(c.partner)) if (!seen.has(b)) bad.push(`${c.name}: partner note for ${b}, which isn't on its product list`);
}
for (const d of drugs) for (const c of d.company.split(" / ").slice(0, 1)) if (!names.has(c)) bad.push(`${d.id}: no company page for ${c}`);
// Search suggestions come from generated/names.json, so every company drug has to be in it.
const plain = (s) => s.replace(/\s*\([^)]*\)/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""), found = new Set((await read("generated/names.json")).map(([x]) => plain(x)));
for (const [c, v] of Object.entries(made.companies)) for (const p of [...v.products, ...v.pipeline]) if (plain(p.name).length > 2 && !found.has(plain(p.name))) bad.push(`${c}: ${p.name} is missing from search. Run node scripts/names.mjs`);
for (const [c, v] of Object.entries(made.companies)) for (const p of v.products) if (!p.generic) bad.push(`${c}: ${p.name} has no generic name. Add it to "generics" in data/companies.json`);
bad.forEach((b) => console.error(b));
console.log(`${n} company products and pipeline entries checked, ${bad.length} problems`);
process.exit(bad.length ? 1 : 0);
