// Key acquisitions: at most five per company, oldest first, only deals that brought a drug the company still lists,
// short text, and an https source with a short quote for each. No prices.
import { readFile } from "node:fs/promises";
const j = async (p) => JSON.parse(await readFile(new URL(`../data/${p}`, import.meta.url), "utf8")), [deals, made] = await Promise.all([j("deals.json"), j("generated/companies.json")]), errs = [];
let n = 0, drafts = 0;
for (const [c, list] of Object.entries(deals.companies)) {
  const co = made.companies[c]; if (!co) { errs.push(`${c}: not a tracked company`); continue; }
  const has = new Set([...co.products, ...co.pipeline].map((p) => p.name.toLowerCase())), at = (x) => `${c}, ${x.bought}`;
  if (!list.length || list.length > 5) errs.push(`${c}: needs one to five deals`);
  list.forEach((d, i) => {
    n++; if (d.draft) drafts++;
    if (!/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(d.when ?? "") || d.when > new Date().toISOString().slice(0, 7)) errs.push(`${at(d)}: the date is missing or in the future`);
    if (i && d.when < list[i - 1].when) errs.push(`${at(d)}: deals go oldest first`);
    if (!d.text || d.text.length > 70 || /\$|billion|million/i.test(d.text)) errs.push(`${at(d)}: the text is missing, over 70 characters or gives a price`);
    if (!d.brought?.length || d.brought.length > 6) errs.push(`${at(d)}: name one to six drugs`);
    for (const b of d.brought ?? []) if (!has.has(b.toLowerCase())) errs.push(`${at(d)}: ${b} is not on the company's list`);
    if (!d.sources?.length) errs.push(`${at(d)}: no source`);
    for (const s of d.sources ?? []) if (!s.source || !/^https:\/\//.test(s.url ?? "") || !s.quote || s.quote.split(/\s+/).length > 15) errs.push(`${at(d)}: a source needs a name, a link and a quote of 15 words or fewer`);
  });
}
errs.forEach((e) => console.log("PROBLEM", e));
console.log(`Deals: ${n} at ${Object.keys(deals.companies).length} companies, ${errs.length} problems, ${deals.reviewed ? drafts : n} still drafts hidden on the published site`);
if (errs.length) process.exit(1);
