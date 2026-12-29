// Every patent year needs a source, must be a sensible year, and must belong to one drug only.
import { readFile } from "node:fs/promises";
const { sources, drugs } = JSON.parse(await readFile(new URL("../data/patents.json", import.meta.url))), errs = [], seen = new Map(), states = ["generics", "biosimilars", "ended", "open"];
for (const [k, s] of Object.entries(sources)) if (!s.source || !/^https:\/\//.test(s.url)) errs.push(`${k}: needs a source and link`);
for (const d of drugs) {
  if (!sources[d.from]) errs.push(`${d.name}: no source`);
  if (d.year !== null && !(d.year >= 2020 && d.year <= 2050)) errs.push(`${d.name}: year looks wrong`);
  if (d.year === null && !d.state && !d.range) errs.push(`${d.name}: needs a year or a state`);
  if (d.state && !states.includes(d.state)) errs.push(`${d.name}: unknown state`);
  if (d.range && (d.year !== null || !/^20\d\d–20\d\d$/.test(d.range))) errs.push(`${d.name}: a range needs two years and no single year`);
  if (d.pending && (!d.year || !d.note)) errs.push(`${d.name}: "in progress" needs a year and a note saying what is undecided`);
  if (d.note?.length > 110) errs.push(`${d.name}: note is over 110 characters`);
  for (const n of d.names) { if (seen.has(n)) errs.push(`${n}: listed under ${seen.get(n)} and ${d.name}`); seen.set(n, d.name); }
}
console.log(`${drugs.length} patent dates checked, ${errs.length} problems`);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
