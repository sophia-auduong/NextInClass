// Competitors for every marketed brand: which diseases each FDA label covers, how the drug works, and who else treats them.
// Sorting is automatic; scripts/match.mjs holds the wording it looks for.
import { readFile, writeFile } from "node:fs/promises";
import { dosing } from "./dose.mjs";
import { chembl, typeOf } from "./type.mjs";
import { diseases, firstTarget, targets, plain, TITLES, PARENT } from "./match.mjs";
const at = (f) => new URL(`../data/${f}`, import.meta.url), FDA = "https://api.fda.gov/drug/", saved = process.argv.find((a) => a.startsWith("--labels="))?.slice(9);
const { companies } = JSON.parse(await readFile(at("generated/companies.json"))), config = JSON.parse(await readFile(at("companies.json")));
async function get(url) { for (let i = 0; ; i++) try { const r = await fetch(url, { signal: AbortSignal.timeout(60000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.json(); } catch (e) { if (i >= 4) throw e; await new Promise((s) => setTimeout(s, 1500 * 2 ** i)); } }
async function pool(items, n, fn) { const q = [...items]; await Promise.all(Array.from({ length: n }, async () => { for (let e; (e = q.shift()) !== undefined;) await fn(e); })); }
/** Some labels leave the route out, so read it from the dosing section. */
const byText = (l) => { const f = [l.dosage_forms_and_strengths].flat().join(" "), two = /tablet/i.test(f) && /injection/i.test(f); if (two) return ["SUBCUTANEOUS", "ORAL"]; const t = [l.dosage_forms_and_strengths, l.dosage_and_administration].flat().join(" ").slice(0, 2500); return [[/tablet|capsule|orally|by mouth/i, "ORAL"], [/subcutaneous/i, "SUBCUTANEOUS"], [/intravenous/i, "INTRAVENOUS"], [/inhal/i, "RESPIRATORY (INHALATION)"], [/topical|cream|ointment/i, "TOPICAL"]].filter(([re]) => re.test(t)).map(([, r]) => r).slice(0, 1); };
const slim = (l) => { const o = l.openfda; return { set: l.set_id, at: l.effective_time, brand: o.brand_name?.[0], generic: o.generic_name?.[0], app: o.application_number?.[0], who: o.manufacturer_name?.[0], epc: o.pharm_class_epc ?? [], route: o.route?.length ? o.route : byText(l), box: !!l.boxed_warning?.length, uses: (l.indications_and_usage ?? []).join(" "), mech: (l.mechanism_of_action ?? []).join(" ").slice(0, 900), dose: (l.dosage_and_administration ?? []).join(" ").slice(0, 9500) }; };
let labels = [];
if (saved) labels = JSON.parse(await readFile(saved));
else {
  const q = encodeURIComponent('openfda.product_type:"HUMAN PRESCRIPTION DRUG" AND (openfda.application_number:NDA* OR openfda.application_number:BLA*)'), page = (s) => get(`${FDA}label.json?limit=100&skip=${s}&sort=effective_time:desc&search=${q}`), first = await page(0);
  labels.push(...first.results.map(slim));
  await pool(Array.from({ length: Math.ceil(first.meta.results.total / 100) - 1 }, (_, i) => (i + 1) * 100), 5, async (s) => { let r = await page(s); for (let i = 0; !r && i < 4; i++) { await new Promise((t) => setTimeout(t, 3000)); r = await page(s); } if (!r) throw new Error("the FDA label file came back incomplete. Try again later"); labels.push(...r.results.map(slim)); });
}
// Two products can share a brand name in the FDA file, such as Ozempic the shot and Ozempic the pill. "sets" in companies.json tells them apart.
const pinned = new Map(Object.entries(config.sets).map(([n, s]) => [s, n]));
for (const l of labels) if (pinned.has(l.set)) l.brand = pinned.get(l.set); else if (config.sets[l.brand]) l.brand = "";
// Some brands lack the usual name fields, so fetch those by the label the company list points to.
const keep = process.argv.find((a) => a.startsWith("--save="))?.slice(7);
const REPACK = /repack|a-s medication|aphena|henry schein|quality care|bryant|nucare|proficient|direct_?rx|physicians total|cardinal|medsource|northwind|asclemed|lake erie|preferred pharm|rebel|unit dose|avkare|american health|major pharm|mckesson|h\.?j\.? harkins|state of florida|dispensing/i;
const named = new Set(labels.filter((l) => !REPACK.test(l.who ?? "")).map((l) => (l.brand ?? "").toLowerCase().replace(/[^a-z0-9]/g, "")));
const lost = Object.entries(companies).flatMap(([c, v]) => v.products.map((p) => ({ ...p, c, set: p.url.match(/setid=([\w-]+)/)?.[1] }))).filter((p) => p.set && !named.has(p.name.toLowerCase().replace(/[^a-z0-9]/g, "")));
await pool(Array.from({ length: Math.ceil(lost.length / 20) }, (_, i) => lost.slice(i * 20, i * 20 + 20)), 5, async (b) => {
  const r = await get(`${FDA}label.json?limit=100&search=${encodeURIComponent(`set_id:(${b.map((p) => `"${p.set}"`).join(" OR ")})`)}`);
  for (const p of b) { const l = r?.results?.find((x) => x.set_id === p.set); if (l) labels.push({ ...slim({ ...l, openfda: l.openfda ?? {} }), brand: p.name, generic: p.generic, who: p.c }); }
});
if (keep) await writeFile(keep, JSON.stringify(labels)); // reuse with --labels= while testing
const key = (s) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const nice = (s) => s.toLowerCase().replace(/(^|[\s(-])[a-z]/g, (x) => x.toUpperCase()).replace(/\b(Xr|Er|Hct|Hd|Iv|Lar|Hfa|Xl|Sr|Ls|Odt)\b/g, (x) => x.toUpperCase());
const brandOf = (s) => nice(s.replace(/\([^)]*\)|\b(kwikpen|solostar|starter pack|flextouch|autoinjector|respules|aerosphere|prefilled syringe|diskus|pen|sensoready|sureclick|pushtronex|7-day|(?<=bixlenvo )sunlenca|ejfv|liquid erc)\b/gi, "").replace(/\s+/g, " ").trim());
const FIRM = [[/glaxo|viiv|stiefel/i, "GSK"], [/merck sharp|organon.*merck/i, "Merck"], [/janssen|johnson|actelion/i, "J&J"], [/genentech|roche/i, "Roche/Genentech"], [/lilly/i, "Eli Lilly"], [/^novo\b/i, "Novo Nordisk"], [/novartis|sandoz inc.*novartis/i, "Novartis"], [/bristol|squibb|celgene|juno/i, "Bristol Myers Squibb"], [/astrazeneca|alexion|medimmune/i, "AstraZeneca"], [/sanofi|genzyme|bioverativ/i, "Sanofi"], [/abbvie|allergan|pharmacyclics/i, "AbbVie"], [/pfizer|pharmacia|wyeth|seagen|roerig|parke-davis|greenstone/i, "Pfizer"], [/amgen|horizon|immunex/i, "Amgen"], [/takeda|shire|millennium/i, "Takeda"], [/^ucb/i, "UCB"], [/boehringer/i, "Boehringer Ingelheim"], [/^teva/i, "Teva"]];
const firm = (s) => FIRM.find(([r]) => r.test(s))?.[1] ?? s.replace(/,? \(?\b(Inc|Ltd|LLC|L\.?P|Co|Corp|Corporation|Limited|GmbH|S\.?A\.?|A\/S|AG|PLC|and Company|Pharmaceuticals?|Pharma|Incorporated|Therapeutics|USA?|America|North America|International|Company)\b\.?\)?/gi, "").replace(/[\s,.&]+$/, "");
const owner = new Map();
for (const [c, v] of Object.entries(companies)) for (const p of v.products) { const k = key(p.name), o = owner.get(k); owner.set(k, { c: o ? `${o.c} / ${c}` : c, approved: p.approved ?? o?.approved }); }
const ROUTES = { ORAL: "By mouth", SUBCUTANEOUS: "Injection under the skin", INTRAVENOUS: "Into a vein", INTRAMUSCULAR: "Injection into a muscle", TOPICAL: "On the skin", OPHTHALMIC: "Eye drops", INTRAVITREAL: "Injection into the eye", "RESPIRATORY (INHALATION)": "Inhaled", NASAL: "Nasal spray", SUBLINGUAL: "Under the tongue", TRANSDERMAL: "Skin patch or gel" };
/** "BRAND is an interleukin-5 (IL-5) antagonist ... indicated" gives the class in the label's own words. */
const mixOf = (l) => plain(l.uses).match(/\b(?:is|are) an? (?:[\w-]+ ){0,3}combination (?:product )?(?:of|containing) (.{5,420}?),? (?:that is )?indicated/i)?.[1];
function klass(l) {
  if (l.epc.length) return l.epc.map((x) => x.replace(/ ?\[EPC\]/, "")).slice(0, 3).join(" + ");
  const mix = mixOf(l);
  if (mix) { const t = targets(mix); return t.length ? `Combination: ${t.join(", ")}` : `Combination of ${mix.replace(/\s*\([^)]*\)/g, "").slice(0, 90)}`; }
  const m = [...plain(l.uses).matchAll(/\b(?:is|are) (?:an? |the )(?!indicated)([^.:;]{5,170}?),? (?:that is )?indicated/gi)].map((x) => x[1]).filter((x) => !/^(prescription|sterile|prodrug)/i.test(x))[0] ?? plain(l.mech).match(/\b(?:is|are) an? ([^.:;]{5,120}?(?:inhibitor|antagonist|agonist|antibody|blocker|modulator|activator)\b)/i)?.[1];
  return m ? m.replace(/\s*\([^)]*\)/g, "").replace(/,.*$/, "").replace(/^(humanized|human|recombinant|fully human|selective|novel|first-in-class)\s+/gi, "").trim().replace(/^[a-z]/, (x) => x.toUpperCase()) : null;
}
// Dosing already checked by hand for the reviewed drugs wins over what the reader finds.
const rowsOf = JSON.parse(await readFile(at("rows.json"))), IDS = { pso: "psoriasis", uc: "uc", cd: "cd", cf: "cf" }, checked = new Map();
for (const d of JSON.parse(await readFile(at("drugs.json")))) for (const i of d.indications) { const v = rowsOf[`${d.id}:${i}`]?.dosing; if (v && d.brand) checked.set(`${key(d.brand)}:${IDS[i]}`, v.split(/ after |, with /)[0].replace(/^Weekly/, "Once a week").replace(/ daily/g, " a day")); }
const by = new Map();
for (const l of labels.sort((a, b) => b.at.localeCompare(a.at))) {
  if (!l.brand || !l.uses || key(l.brand) === key(l.generic) || /^kit\b/i.test(l.brand)) continue;
  const n = brandOf(l.brand), k = key(n), old = by.get(k), good = !REPACK.test(l.who ?? "");
  const w = (s) => (s ?? "").toLowerCase().split(/[\s,/-]/)[0];
  if (key(n) === key(l.generic) || !k || (w(n).length > 4 && w(n) === w(l.generic)) || /^\W|^n\/a$|diluting|diluent|test kit/i.test(n)) continue;
  if (!old || (good && !old.good)) by.set(k, { ...l, n, good }); else if (good && old.good) old.route = [...new Set([...old.route, ...l.route])];
}
const list = [];
for (const [k, l] of by) {
  let d = diseases(l.uses), how = klass(l); const own = owner.get(k), t = targets([...l.epc, how ?? "", mixOf(l) ?? ""].join(" + ")), t2 = t.length ? t : firstTarget(plain(l.mech).slice(0, 260));
  // Bone drugs name cancers only because they protect bone in those patients.
  if (t2.includes("RANK ligand")) d = d.filter((x) => x === "osteoporosis");
  if (!d.length) continue;
  if (/^(tyrosine )?kinase inhibitor$/i.test(how ?? "") && t2[0]) how = `${t2[0]} kinase inhibitor`;
  how ??= t2[0] ? `Acts on ${t2[0]}` : null;
  if (/diagnostic|imaging|contrast agent/i.test(`${how} ${plain(l.uses).slice(0, 400)}`) && !/treatment of/i.test(plain(l.uses).slice(0, 600))) continue; // scan agents aren't treatments
  const often = dosing(l.dose, d, `${t2.includes("Insulin") ? "insulin" : ""} ${l.route.some((x) => /OPHTHALMIC|INTRAVITREAL|INTRAOCULAR/.test(x)) ? "eye" : ""}`); for (const x of d) if (checked.has(`${k}:${x}`)) often[x] = checked.get(`${k}:${x}`);
  const same = new Set(d.map((x) => often[x])).size === 1;
  const base = (l.generic ?? "").toLowerCase().replace(/-[a-z]{4}\b/g, "").trim();
  list.push({ n: l.n, g: base, lab: `${how ?? ""}. ${plain(l.uses).slice(0, 400)} ${plain(l.mech).slice(0, 300)}`, c: own?.c ?? firm(l.who ?? ""), h: how, t: t2, r: [...new Set(l.route.map((x) => ROUTES[x] ?? nice(x)))].slice(0, 2).join(" or ") || null, f: same ? often[d[0]] : often, b: l.box ? 1 : 0, d, a: own?.approved?.slice(0, 4) ?? null, u: l.set, copy: /^BLA/.test(l.app ?? "") && (/-[a-z]{4}\b/.test((l.generic ?? "").toLowerCase()) || /(cept|mab|grastim)$/.test(base)), app: l.app ?? "" });
}
// First approval year for brands outside the company lists.
const miss = list.filter((x) => !x.a), year = new Map();
await pool(Array.from({ length: Math.ceil(miss.length / 40) }, (_, i) => miss.slice(i * 40, i * 40 + 40)), 6, async (b) => {
  const r = await get(`${FDA}drugsfda.json?limit=1000&search=${encodeURIComponent(`application_number:(${[...new Set(b.map((x) => x.app))].filter(Boolean).join(" OR ")})`)}`);
  for (const a of r?.results ?? []) { const d = (a.submissions ?? []).filter((s) => s.submission_type === "ORIG" && s.submission_status === "AP").map((s) => s.submission_status_date).sort()[0]; if (d) year.set(a.application_number, d.slice(0, 4)); }
});
for (const x of miss) x.a = year.get(x.app) ?? null;
// Some labels name a firm that only repacks the drug. "makers" in companies.json names the real one.
for (const x of list) x.c = config.makers[x.n] ?? x.c;
// The FDA's approval files leave out cell therapies, so the company list fills in the year.
const since = new Map(Object.values(companies).flatMap((v) => v.products.map((p) => [p.name, p.approved]))); for (const x of list) x.a ??= since.get(x.n)?.slice(0, 4);
// Biosimilars sit behind the original brand instead of filling the list.
const original = new Map();
for (const x of [...list].sort((a, b) => (a.a ?? "9").localeCompare(b.a ?? "9"))) if (/^BLA/.test(x.app) && !original.has(x.g)) original.set(x.g, x);
// Only products on the FDA's biosimilar list count: a few same-ingredient drugs, like Zymfentra and Lytenava, were approved as new drugs.
const listed = new Map(Object.entries(JSON.parse(await readFile(at("generated/biosimilars.json"))).list).flatMap(([o, l]) => l.flatMap((x) => x.n.split(" and ").map((n) => [key(n), o]))));
for (const x of list) { const to = listed.get(key(x.n)) ?? listed.get(key(x.n.split(" ")[0])), o = list.find((l) => l.n === to) ?? original.get(x.g); if (to && o && o !== x) x.of = o.n; }
// Drug type: reviewed drugs keep the type already checked by hand.
const made = JSON.parse(await readFile(at("generated/made.json"))), reviewed = new Map(JSON.parse(await readFile(at("drugs.json"))).flatMap((x) => [x.brand, x.generic].filter(Boolean).map((s) => [key(s), x.modality])));
const news = Object.entries(companies).flatMap(([c, v]) => v.pipeline.filter((p) => !p.approved).map((p) => ({ ...p, c })));
const seen = JSON.parse(await readFile(at("generated/types.json"), "utf8").catch(() => "{}")); // names already looked up
const chem = await chembl([...list.flatMap((x) => [x.g, x.g.replace(/ (?:sodium|hydrochloride|hcl|mesylate|maleate|tartrate|succinate|phosphate|sulfate|calcium|potassium|fumarate|acetate|tosylate|citrate|besylate|bromide|hydrobromide|tromethamine|disoproxil|medoxomil|dihydrate|monohydrate|propionate|furoate|dipropionate|malate|lactate|nitrate|magnesium|pamoate|etexilate|chloride|arginine|meglumine)\b.*$/, "")]), ...news.map((p) => p.name)], get, seen);
await writeFile(at("generated/types.json"), JSON.stringify(Object.fromEntries([...chem].sort(([a], [b]) => a.localeCompare(b))), null, 0).replace(/,"/g, ',\n"') + "\n");
const chemOf = (s) => chem.get(s.toUpperCase()) ?? chem.get(s.toUpperCase().replace(/ \w+$/, "")) ?? null;
for (const x of list) x.m = reviewed.get(key(x.n)) ?? typeOf({ names: [x.g || x.n], brand: x.n, label: x.lab, how: x.h ?? "", app: x.app, nci: made[x.n.toLowerCase()]?.t, chem: chemOf(x.g) });
// A CAR-T is one infusion. Its label's daily doses are for the chemotherapy or medicines given around it.
for (const x of list) if (x.m === "CAR-T cell therapy") x.f = "Single dose";
const byHand = config.cber.filter((x) => x.rival && !list.some((l) => key(l.n) === key(x.name))).map((x) => ({ n: x.name, g: x.generic, c: x.company, ...x.rival, a: x.approved.slice(0, 4), u: x.url }));
const brands = [...list.map(({ copy, app, g, lab, ...x }) => ({ ...x, g: config.generics[x.n] ?? g })), ...byHand].sort((a, b) => a.n.localeCompare(b.n));
const coming = Object.entries(companies).flatMap(([c, v]) => v.pipeline.filter((p) => !p.approved).map((p) => ({ n: p.name, c, p: p.phase, m: reviewed.get(key(p.name)) ?? list.find((x) => key(x.n) === key(p.name))?.m ?? typeOf({ names: [p.name], nci: made[p.name.toLowerCase()]?.t, chem: chemOf(p.name) }), d: [...new Set(p.uses.flatMap((u) => diseases(u)))], u: p.nct }))).filter((x) => x.d.length);
await writeFile(at("generated/rivals.json"), `{"refreshed":"${new Date().toLocaleDateString("en-CA")}","diseases":${JSON.stringify(TITLES)},"parent":${JSON.stringify(PARENT)},\n"brands":[\n${brands.map((x) => JSON.stringify(x)).join(",\n")}\n],\n"coming":[\n${coming.map((x) => JSON.stringify(x)).join(",\n")}\n]}\n`);
const ours = Object.values(companies).flatMap((v) => v.products), have = new Set(brands.map((x) => key(x.n)));
console.log(`${brands.length} brands and ${coming.length} pipeline drugs sorted by disease; ${ours.filter((p) => have.has(key(p.name))).length} of ${ours.length} company products covered; type known for ${brands.filter((x) => x.m).length} brands and ${coming.filter((x) => x.m).length} pipeline drugs`);
