// "What's new": each phrase names a product we list, stays short and keeps its label quote; each dated result belongs to a row that has one.
import { readFile } from "node:fs/promises";
const j = async (p) => JSON.parse(await readFile(new URL(`../data/${p}`, import.meta.url), "utf8"));
const [fresh, made, rows] = await Promise.all([j("new.json"), j("generated/companies.json"), j("rows.json")]), errs = [], MAX = 60;
const all = Object.values(made.companies).flatMap((c) => c.products), since = `${+made.refreshed.slice(0, 4) - 1}${made.refreshed.slice(5).replace("-", "")}`;
for (const [n, t] of Object.entries(fresh.treats)) {
  if (!all.some((p) => p.name === n)) errs.push(`${n}: not a listed product`);
  if (!t.text || t.text.length > MAX) errs.push(`${n}: needs a phrase of ${MAX} characters or fewer`);
  if (!t.quote) errs.push(`${n}: no label quote`);
}
for (const [k, d] of Object.entries(fresh.results)) { if (!rows[k]?.efficacy) errs.push(`${k}: no result in rows.json`); if (!/^20\d\d-\d\d-\d\d$/.test(d)) errs.push(`${k}: date looks wrong`); }
// New uses: same rules, plus a month. "skip" lists label changes that add no new use, with the reason.
let told = 0;
for (const [n, l] of Object.entries(fresh.uses)) for (const u of l) {
  told++;
  if (!all.some((p) => p.name === n)) errs.push(`${n}: not a listed product`);
  if (!u.text || u.text.length > 72) errs.push(`${n}: a new use needs a phrase of 72 characters or fewer`);
  if (!u.quote || !/^20\d\d-\d\d$/.test(u.on)) errs.push(`${n}: a new use needs a quote and a month`);
}
const unread = [...new Set(all.filter((p) => p.changed && !((p.approved ?? "") >= since) && p.changed[0] > (fresh.skip[p.name]?.on ?? "") && !fresh.uses[p.name]?.some((u) => u.on >= p.changed[0])).map((p) => `${p.name} (${p.changed[0]})`))];
if (unread.length) console.log(`NOTE: FDA labels with changed uses to read: ${unread.join(", ")}`);
// A drug approved since the last edit still shows, with its area instead of a phrase, so this is only a reminder.
const missing = [...new Set(all.filter((p) => (p.approved ?? "") >= since && !fresh.treats[p.name]).map((p) => p.name))];
if (missing.length) console.log(`NOTE: new approvals without a phrase in data/new.json: ${missing.join(", ")}`);
console.log(`${Object.keys(fresh.treats).length + Object.keys(fresh.results).length + told} "what's new" entries checked, ${errs.length} problems`);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
