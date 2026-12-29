// Biosimilars the FDA has approved, by original brand, from the FDA's own list. Companies come from each drug's FDA label, or from the approval record if there's no label yet.
import { readFile, writeFile } from "node:fs/promises";
// Corrections by hand, where the FDA's page or a label is wrong or silent: "names" puts the copy of the first original first.
const FIX = JSON.parse(await readFile(new URL("../data/companies.json", import.meta.url), "utf8")).biosimilars;
const LIST = "https://www.fda.gov/drugs/biosimilars/biosimilar-product-information", API = "https://api.fda.gov/drug/";
const get = async (u, as = "json") => { for (let i = 0; ; i++) try { const r = await fetch(u, { signal: AbortSignal.timeout(25000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r[as](); } catch (e) { if (i > 2) throw e; await new Promise((s) => setTimeout(s, 1500 * (i + 1))); } };
const text = (s) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&rsquo;|&#0?39;/g, "’").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(), key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const page = await get(LIST, "text"), asOf = page.match(/Content current as of:[\s\S]{0,200}?datetime="(\d{4}-\d\d-\d\d)/)?.[1];
const rows = (page.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) ?? []).map((r) => [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => text(c[1]))).filter((r) => r.length > 2);
if (!asOf || rows.length < 90) throw new Error(`The FDA biosimilar page has changed: ${rows.length} rows, dated ${asOf}`);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// Firms that only repack someone else's drug, and units better known by their parent's name.
const REPACK = /A-S Medication|Northstar|Henry Schein|Cordavis|Physicians Total|HJ Harkins|Medical Purchasing/i, PARENT = [[/Nuvaila/i, "Amgen"], [/Cephalon/i, "Teva"], [/Hospira/i, "Pfizer"], [/Dr\.? ?Reddy/i, "Dr. Reddy’s"], [/Sanofi/i, "Sanofi"], [/Pfizer/i, "Pfizer"], [/Genentech/i, "Roche/Genentech"], [/Merck/i, "Merck"], [/Janssen/i, "J&J"], [/Eli Lilly/i, "Eli Lilly"], [/Celltrion/i, "Celltrion"], [/Biogen/i, "Biogen"], [/Accord Bio/i, "Accord BioPharma"], [/Bio-Thera/i, "Bio-Thera"], [/Vifor/i, "Vifor"]];
const nice = (s) => PARENT.find(([r]) => r.test(s))?.[1] ?? s.replace(/,? \(?\b(Inc|Ltd|LLC|L\.?P|Co|Corp|Limited|PTE|SA|AG|AB|Pharmaceuticals?|Pharms?|Labs|Therapeutics|USA|Solutions|Sciences)\b\.?\)?/gi, "").replace(/[\s,.&]+$/, "").replace(/\b[A-Z]{4,}\b/g, (w) => w[0] + w.slice(1).toLowerCase());
const one = async ([title, when, ref]) => {
  const names = title.replace(/\s*\(.*$/, "").split(/ and /), g = (title.match(/\(([^)]+)/)?.[1] ?? "").replace(/\s+/g, "").replace(/^(insulin|epoetin)/i, "$1 ").toLowerCase(), [m, y] = when.split(" ");
  const labels = await Promise.all(names.map((n) => get(`${API}label.json?limit=20&search=${encodeURIComponent(`openfda.brand_name:"${n}"`)}`))), firms = [...new Set(labels.flatMap((l) => l?.results ?? []).flatMap((x) => x.openfda.manufacturer_name ?? []))];
  const own = firms.filter((f) => !REPACK.test(f)), holder = own.length ? null : (await get(`${API}drugsfda.json?limit=3&search=${encodeURIComponent(`products.brand_name:"${names[0]}"`)}`))?.results?.[0]?.sponsor_name;
  const c = [...new Set((own.length ? own : holder ? [holder] : firms).map(nice))].sort().join(" and "), a = `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, "0")}`;
  let refs = ref.replace(/Neluasta/, "Neulasta").replace(/\s*\(.*$/, "").split(/ and /); if (/denosumab/.test(g)) refs = ["Prolia", "Xgeva"];
  // Two names usually mean one copy of each original. The osteoporosis one matches Prolia; the longer name (an IV form) matches Simponi Aria.
  const bone = labels.map((l) => (l?.results ?? []).some((x) => /osteoporosis/i.test((x.indications_and_usage ?? []).join(" ").slice(0, 900)))), first = names.length === 2 && (/denosumab/.test(g) ? bone[0] !== bone[1] ? (bone[0] ? 0 : 1) : -1 : names[1].startsWith(names[0]) ? 0 : -1);
  const fix = FIX[names.join(" and ")]; if (fix?.names) return refs.map((r, i) => [r, { n: fix.names[i], g: fix.g, c: fix.c, a, l: labels[names.indexOf(fix.names[i])]?.results?.length ? 1 : 0 }]);
  return refs.map((r, i) => { const n = refs.length === 2 && names.length === 2 && first >= 0 ? names[i ? 1 - first : first] : names.join(" and "), k = names.indexOf(n); return [r, { n, g, c: fix?.c ?? c, a, l: (k < 0 ? labels : [labels[k]]).some((x) => x?.results?.length) ? 1 : 0 }]; });
};
const out = {}, queue = rows.map((r, i) => [i, r]), done = [];
await Promise.all(Array.from({ length: 6 }, async () => { for (let x; (x = queue.shift());) done[x[0]] = await one(x[1]); }));
for (const [r, x] of done.flat()) (out[r] ??= []).push(x);
const flat = Object.values(out).flat(), bad = flat.filter((x) => !/^\d{4}-(0[1-9]|1[0-2])$/.test(x.a) || !x.n || !x.g);
if (bad.length) throw new Error(`Couldn't read: ${bad.map((x) => x.n).join(", ")}`);
await writeFile(new URL("../data/generated/biosimilars.json", import.meta.url), `{"asOf":"${asOf}","url":"${LIST}","list":{\n${Object.entries(out).sort().map(([k, l]) => `${JSON.stringify(k)}:[\n${l.map((x) => JSON.stringify(x)).join(",\n")}]`).join(",\n")}\n}}\n`);
console.log(`${rows.length} biosimilar approvals for ${Object.keys(out).length} original brands, from the FDA's list dated ${asOf}; no company found for ${flat.filter((x) => !x.c).map((x) => x.n).join(", ") || "none"}`);
