// Everyday disease names: lower case, never a drug or company name, and each one leads to different wording.
import { readFile } from "node:fs/promises";
const j = async (p) => JSON.parse(await readFile(new URL(`../data/${p}`, import.meta.url), "utf8")), { names } = await j("also.json"), errs = [];
const taken = new Set((await j("generated/names.json")).flatMap(([b, g]) => [b, g]).filter(Boolean).map((x) => x.toLowerCase()));
for (const [k, v] of Object.entries(names)) {
  if (k !== k.toLowerCase() || k !== k.trim()) errs.push(`"${k}" should be lower case with no extra spaces`);
  if (taken.has(k)) errs.push(`"${k}" is also a drug name`);
  if (!v.length || v.length > 8) errs.push(`"${k}" needs between 1 and 8 names to search`);
  if (new Set(v.map((x) => x.toLowerCase())).size !== v.length) errs.push(`"${k}" lists the same wording twice`);
  if (v.length === 1 && v[0].toLowerCase() === k) errs.push(`"${k}" only leads to itself`);
  for (const x of [k, ...v]) if (/["\\()[\]:\u2018\u2019\u2011]/.test(x)) errs.push(`"${x}" has a character the FDA's search can't read`);
}
errs.forEach((e) => console.log("PROBLEM", e));
console.log(`${Object.keys(names).length} everyday disease names checked, ${errs.length} problems`);
process.exit(errs.length ? 1 : 0);
