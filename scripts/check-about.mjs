// Company one-liners: every company has one, it fits on two lines, and it has a source with the exact words behind it.
// They all read "<Country> drugmaker focused on x, y and z." and, if there is a landmark drug, "Known for <drug>." with its own source.
// Also stops Wikipedia being used as a source anywhere in the data.
import { readFile, readdir } from "node:fs/promises";
const j = async (p) => JSON.parse(await readFile(new URL(`../data/${p}`, import.meta.url), "utf8")), [about, made] = await Promise.all([j("about.json"), j("generated/companies.json")]), errs = [], MAX = 100;
for (const c of Object.keys(made.companies)) if (!about.companies[c]) errs.push(`${c}: no description`);
for (const [c, a] of Object.entries(about.companies)) {
  if (!made.companies[c]) errs.push(`${c}: not a tracked company`);
  if (!a.text || a.text.length > MAX) errs.push(`${c}: the description is missing or over ${MAX} characters`);
  if (!a.source || !/^https:\/\//.test(a.url ?? "")) errs.push(`${c}: no source`);
  if (!a.quote) errs.push(`${c}: no supporting words from the source`);
  if (!/^\p{Lu}\S+ (drugmaker|biotech|company) focused on .+ and .+\./u.test(a.text ?? "")) errs.push(`${c}: doesn't follow the pattern "country, focused on x, y and z"`);
  if (!a.calls?.words || !a.calls.source || !/^https:\/\//.test(a.calls.url ?? "")) errs.push(`${c}: what the company calls itself is missing, or has no source`);
  else if (/^\S+ biotech /.test(a.text ?? "") !== /biotech/i.test(a.calls.words)) errs.push(`${c}: "biotech" is only for companies that call themselves one`);
  const k = a.known, named = a.text?.match(/Known for (.+)\.$/)?.[1];
  if (named !== k?.drug) errs.push(`${c}: the landmark drug in the line and its source don't match`);
  if (k && (!k.why || k.why.length > MAX || !k.source || !k.quote || !/^https:\/\//.test(k.url ?? ""))) errs.push(`${c}: the landmark drug needs a short reason, a source and its exact words`);
}
for (const f of await readdir(new URL("../data/", import.meta.url), { recursive: true })) if (f.endsWith(".json") && /wikipedia|wikidata/i.test(await readFile(new URL(`../data/${f}`, import.meta.url), "utf8"))) errs.push(`${f}: Wikipedia is not an allowed source`);
errs.forEach((e) => console.log("PROBLEM", e));
console.log(`${Object.keys(about.companies).length} company descriptions checked, ${errs.length} problems`);
process.exit(errs.length ? 1 : 0);
