// Every target and pathway page has a short, sourced explanation.
import { readFile } from "node:fs/promises";
const j = async (p) => JSON.parse(await readFile(new URL(`../data/${p}`, import.meta.url), "utf8")), [{ targets }, drugs] = await Promise.all([j("targets.json"), j("drugs.json")]), errs = [];
const want = new Set(drugs.flatMap((d) => [d.mechanism, ...d.pathway.split(" + ")]));
for (const k of want) if (!targets[k]) errs.push(`${k}: no explanation`);
for (const [k, t] of Object.entries(targets)) {
  if (!want.has(k)) errs.push(`${k}: no drug has this target now`);
  if (!t.text || t.text.length > 205 || (t.text.match(/[.!?](?= |$)/g) ?? []).length > 2) errs.push(`${k}: should be one or two short sentences`);
  if (!t.cites?.length || t.cites.some((c) => !c.source || !c.quote || !/^https:\/\//.test(c.url) || /wikipedia/i.test(c.url))) errs.push(`${k}: needs a source with a name, link and quote`);
}
errs.forEach((e) => console.log("PROBLEM", e));
console.log(`${Object.keys(targets).length} target explanations checked, ${errs.length} problems`);
process.exit(errs.length ? 1 : 0);
