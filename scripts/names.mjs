// Search names, as [name, generic, company, 1 if approved, first approval, FDA page]. The last two are only for approvals the FDA drug file leaves out.
// Search suggestions: every brand and pipeline drug the site knows by name, so typing "lit" offers Litfulo (ritlecitinib), Pfizer.
import { readFile, writeFile } from "node:fs/promises";
import { generic } from "../lib/generic.ts";
const at = (p) => new URL(`../data/generated/${p}`, import.meta.url), j = async (p) => JSON.parse(await readFile(at(p), "utf8"));
const [{ companies }, { brands, coming }] = await Promise.all([j("companies.json"), j("rivals.json")]), all = new Map();
const add = (n, g, c, sold = 0, date = "", url = "") => { const name = n.replace(/\s*\([^)]*\)/g, "").trim(), k = name.toLowerCase().replace(/[^a-z0-9]/g, ""); if (k.length > 2 && !all.has(k)) all.set(k, [name, generic(name, g) ?? "", c, sold, ...(url ? [date, url] : [])]); };
for (const [c, v] of Object.entries(companies)) v.products.forEach((p) => add(p.name, p.generic, c, 1, p.approved ?? "", !p.approved || p.url.includes("www.fda.gov") ? p.url : ""));
for (const [c, v] of Object.entries(companies)) v.pipeline.forEach((p) => add(p.name, "", c));
for (const b of brands) add(b.n, b.g ?? "", b.c, 1, "", b.a ? "" : `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${b.u}`);
for (const b of coming) add(b.n, "", b.c);
const list = [...all.values()].sort((a, b) => a[0].localeCompare(b[0]));
await writeFile(at("names.json"), `[\n${list.map((x) => JSON.stringify(x)).join(",\n")}\n]\n`);
console.log(`${list.length} drug names ready for search`);
