// Every summary sentence must cite the tracker, and its numbers, dates, dosing and drug names must match what it cites.
import { readFile } from "node:fs/promises";
const j = async (f) => JSON.parse(await readFile(new URL(`../data/${f}`, import.meta.url)));
const [drugs, rows, labels, trials, sums] = await Promise.all(["drugs.json", "rows.json", "generated/labels.json", "generated/trials.json", "summaries.json"].map(j));
const D = Object.fromEntries(drugs.map((d) => [d.id, d]));
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const MON = "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec";
const ym = (s) => { const m = s && (s.match(/^(\d{4})-?(\d{2})/)); return m ? `${MON.split("|")[m[2] - 1]} ${m[1]}` : ""; };
const errs = []; let n = 0;

function matching(c) {
  const hit = (d, ind) => {
    const r = rows[`${d.id}:${ind}`];
    return !!r && (!c.status || r.status === c.status) && (!c.mechanism || d.mechanism === c.mechanism) && (!c.pathway || d.pathway.split(" + ").includes(c.pathway))
      && (!c.route || r.route?.startsWith(c.route)) && (c.boxed === undefined || !!labels[d.id]?.boxedWarningText === c.boxed);
  };
  return drugs.filter((d) => (c.all ? c.inds.every((i) => hit(d, i)) : c.inds.some((i) => hit(d, i))));
}
for (const [area, s] of Object.entries(sums)) for (const sec of s.sections) for (const it of sec.items) {
  n++;
  const bad = (m) => errs.push(`${area}: ${m}\n    "${it.text}"`);
  const plain = it.text.replace(/ \([^)]*\)/g, "").length; // companies in parentheses don’t count
  if (plain > 72 || it.text.length > 120) bad(`${it.text.length} characters is over two lines`);
  if (!it.cites.length) bad("no citation");
  const known = new Set(), pct = new Set(), dates = new Set(), dosing = [];
  for (const cite of it.cites) {
    if (cite === "crowding") { if (!it.counts.length) bad("cites the crowding table without a count to check"); continue; }
    const [key, field] = cite.split("."), [id] = key.split(":"), r = rows[key];
    if (!r) { bad(`unknown row ${key}`); continue; }
    known.add(id);
    if (field === "label") { if (r.status !== "Marketed" || !labels[id]) bad(`${key} has no label for this use`); else { dates.add(ym(labels[id].firstApproval)); dosing.push(r.dosing ?? ""); } }
    else if (field === "efficacy") { if (!r.efficacy) bad(`${key} has no result`); else { [r.efficacy.drug, r.efficacy.placebo].forEach((x) => pct.add(String(x))); for (const m of (r.efficacy.note ?? "").matchAll(/(\d+(?:\.\d+)?)%/g)) pct.add(m[1]); } }
    else if (field === "catalyst") { const k = r.catalyst; if (!k) bad(`${key} has no milestone`); else { dates.add(k.when?.toLowerCase()); const m = k.text.match(new RegExp(`(${MON})\\w* (?:\\d+, )?(\\d{4})`)); if (m) dates.add(`${m[1]} ${m[2]}`); dates.add(ym(trials[key].find((t) => t.nct === k.nct)?.completion)); } }
    else bad(`unknown field ${cite}`);
  }
  for (const c of it.counts) {
    const m = matching(c); m.forEach((d) => known.add(d.id));
    if (m.length !== c.n) bad(`count says ${c.n}, data says ${m.length}`);
    if (!c.silent && !new RegExp(`\\b(${c.n}|${WORDS[c.n] ?? c.n})\\b`, "i").test(it.text)) bad(`count ${c.n} isn't in the text`);
  }
  for (const m of it.text.matchAll(/(\d+(?:\.\d+)?)%/g)) if (!pct.has(m[1])) bad(`${m[0]} isn't in a cited result`);
  for (const m of it.text.matchAll(/every (\d+) weeks/g)) if (!dosing.some((x) => x.toLowerCase().includes(m[0]))) bad(`"${m[0]}" isn't in cited dosing`);
  for (const m of it.text.matchAll(new RegExp(`Q[1-4] \\d{4}|(?:mid-|late )\\d{4}|(?:${MON})[a-z]* \\d{4}`, "g"))) {
    const v = /^(Q|mid|late)/.test(m[0]) ? m[0].toLowerCase() : m[0].replace(/^(\w{3})\w*/, "$1");
    if (!dates.has(v)) bad(`date ${m[0]} isn't in a cited source`);
  }
  for (const d of drugs) for (const nm of [d.brand, d.generic]) if (nm && it.text.toLowerCase().includes(nm.toLowerCase()) && !known.has(d.id)) bad(`${nm} is named but not cited`);
}
const dz = await j("diseases.json");
const every = (d) => [d.what, d.trend, ...d.burden, ...d.levels.flatMap((l) => [l.means, l.treat])];
for (const [k, d] of Object.entries(dz.diseases)) for (const x of every(d)) {
  if (!x.text || !x.source) errs.push(`${k}: a fact is missing its text or source`);
  if (x.text.length > 72) errs.push(`${k}: over two lines: "${x.text}"`);
  if (!/^https:\/\/(pubmed\.ncbi\.nlm\.nih\.gov|www\.niddk\.nih\.gov)\//.test(x.url)) errs.push(`${k}: disease facts must cite a paper or the NIH: ${x.url}`);
}
const NIH = /^https:\/\/(pubmed\.ncbi\.nlm\.nih\.gov|www\.niddk\.nih\.gov)\//;
for (const k of Object.keys(dz.diseases)) {
  const p = dz.people[k];
  if (!p?.us) { errs.push(`${k}: no US patient count`); continue; }
  for (const c of [p.us, p.world]) {
    if (!c) continue;
    const m = c.text.match(/^(\d+(?:\.\d+)?) million$/), shown = m ? m[1] * 1e6 : +c.text.replaceAll(",", "");
    if (!(Math.abs(shown - c.n) <= c.n * 0.03)) errs.push(`${k}: "${c.text}" doesn't match ${c.n}`);
    if (!NIH.test(c.url) || !c.source) errs.push(`${k}: patient counts must cite a paper or the NIH: ${c.url}`);
  }
  if (p.world && p.world.n < p.us.n) errs.push(`${k}: worldwide count is below the US count`);
}
if (dz.rare.under !== 200000 || !dz.rare.url.startsWith("https://www.fda.gov/")) errs.push("rare disease rule must be the FDA's 200,000 people in the US");
console.log(`${n} summary sentences checked, ${errs.length} problems`);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
