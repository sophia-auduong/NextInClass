// US patient numbers and trends for searched diseases: short, sourced, and never two answers for one name.
import { readFile } from "node:fs/promises";
const j = async (p) => JSON.parse(await readFile(new URL(`../data/${p}`, import.meta.url), "utf8")), { diseases } = await j("people.json"), errs = [], seen = new Map();
for (const [n, d] of Object.entries(diseases)) {
  if (!d.names.includes(n.toLowerCase())) errs.push(`${n}: its own name isn't in its list of names`);
  for (const x of d.names) { if (x !== x.toLowerCase()) errs.push(`${n}: "${x}" should be lower case`); if (seen.has(x)) errs.push(`"${x}" is listed for both ${seen.get(x)} and ${n}`); seen.set(x, n); }
  for (const [k, f] of [["count", d.us], ["trend", d.trend], ...(d.us.also ? [["second source", { text: "x", ...d.us.also }]] : [])]) {
    if (!f.text || !f.source || !f.quote || !/^https:\/\//.test(f.url) || /wikipedia/i.test(f.url)) errs.push(`${n}: the ${k} needs text, a source name, a link and a quote`);
    if (f.text.length > 110) errs.push(`${n}: the ${k} is too long`);
    if ((f.quote ?? "").split(/\s+/).length >= 15) errs.push(`${n}: the ${k} quote should be under 15 words`);
  }
  if (!["up", "flat", "down", "mixed"].includes(d.trend.dir) || !d.trend.label) errs.push(`${n}: unknown trend`);
  if (!/\d{4}/.test(`${d.us.who} ${d.us.source}`) && d.us.source !== "CDC") errs.push(`${n}: say which year the count is from`);
}
errs.forEach((e) => console.log("PROBLEM", e));
console.log(`${Object.keys(diseases).length} diseases' patient numbers checked, ${errs.length} problems`);
process.exit(errs.length ? 1 : 0);
