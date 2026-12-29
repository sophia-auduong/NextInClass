// The approved use of drugs the FDA's label search can't look up by name: vaccines, cell therapies and a few others such as Ozempic.
// The wording comes from the same labels on DailyMed (NIH). Zenddmya's comes from its FDA page until DailyMed lists it.
import { readFile, writeFile } from "node:fs/promises";
const at = (p) => new URL(`../data/${p}`, import.meta.url), json = async (p) => JSON.parse(await readFile(at(p), "utf8"));
const [{ companies }, { cber }] = await Promise.all([json("generated/companies.json"), json("companies.json")]), DM = "https://dailymed.nlm.nih.gov/dailymed/services/v2/spls";
const get = async (u, kind = "json") => { for (let i = 0; i < 4; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(25000) }); if (r.ok) return await r[kind](); if (r.status === 404) return null; } catch {} await new Promise((r) => setTimeout(r, 800 * (i + 1))); } throw new Error(`No answer: ${u}`); };
const pool = async (list, n, f) => { const q = list.map((x, i) => [x, i]), out = []; await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = q.shift()); ) out[x[1]] = await f(x[0]); })); return out; };
const all = Object.entries(companies).flatMap(([c, v]) => v.products.map((p) => ({ name: p.name, c, set: p.url.match(/setid=([\w-]+)/)?.[1] }))), listed = all.filter((p) => p.set);
// Which labels does the FDA's search miss? Ask for them by number, 20 at a time.
const gaps = (await pool(Array.from({ length: Math.ceil(listed.length / 20) }, (_, i) => listed.slice(i * 20, i * 20 + 20)), 4, async (b) => {
  const r = await get(`https://api.fda.gov/drug/label.json?limit=100&search=${encodeURIComponent(`set_id:(${b.map((p) => `"${p.set}"`).join(" OR ")})`)}`), by = new Map((r?.results ?? []).map((x) => [x.set_id, x]));
  return b.filter((p) => { const l = by.get(p.set); return !l?.openfda?.brand_name || !l.indications_and_usage; });
})).flat().concat(all.filter((p) => !p.set));
const text = (x) => x.replace(/<excerpt\b[\s\S]*?<\/excerpt>/g, " ").replace(/<caption\b[^>]*>\s*[•○o▪]?\s*<\/caption>/g, "").replace(/<item\b[^>]*>/g, " • ").replace(/<\/(paragraph|title|item|td|caption)>/g, " ").replace(/<[^>]+>/g, "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\u2011/g, "-").replace(/\s+/g, " ").trim();
// Most labels carry a short summary. It leads when the full text is split into subsections, so every use gets a mention.
const tell = (x) => { const s = x.match(/<excerpt\b[\s\S]*?<\/excerpt>/)?.[0], body = text(x).replace(/^[\d.\s]*INDICATIONS\s*(AND|&)\s*USAGE\s*:?\s*/i, ""); return s && (x.match(/<section\b/g) ?? []).length > 1 ? `${text(s.replace(/<\/?excerpt[^>]*>/g, " "))} ${body}` : body; };
/** The whole "Indications and usage" section, subsections included. */
function section(xml) {
  const i = xml.includes('code="34067-9"') ? xml.indexOf('code="34067-9"') : xml.search(/INDICATIONS\s+(AND|&amp;)\s+USAGE\s*:?\s*</); if (i < 0) return null; const from = xml.lastIndexOf("<section", i), tag = /<section\b|<\/section>/g; tag.lastIndex = from;
  for (let d = 0, m; (m = tag.exec(xml)); ) { d += m[0] === "</section>" ? -1 : 1; if (!d) return tell(xml.slice(from, m.index).replace(/<effectiveTime\b[^>]*\/?>/g, "")).replace(/^(1\s*\.?\s*)?INDICATIONS\s*(AND|&)\s*USAGE\s*:?\s*/i, "").replace(/(\s•)+(?=\s•)/g, ""); }
  return null;
}
const FDA_PAGE = Object.fromEntries(cber.filter((x) => x.label).map((x) => [x.name, x]));
const out = {}, lost = [];
await pool(gaps, 5, async (p) => {
  const hand = FDA_PAGE[p.name]; let set = p.set;
  if (!set) {
    const find = async (n) => ((await get(`${DM}.json?pagesize=20&drug_name=${encodeURIComponent(n)}`))?.data ?? []).filter((x) => new RegExp(`\\b${n}\\b`, "i").test(x.title) && !/A-S MEDICATION|HENRY SCHEIN|REPACK/i.test(x.title)).sort((a, b) => new Date(b.published_date) - new Date(a.published_date))[0]?.setid;
    set = (await find(p.name)) ?? (await find(p.name.split(" ")[0]));
  }
  if (!set) { if (hand) out[p.name.toLowerCase()] = { full: hand.label, date: hand.approved, url: hand.url, route: null }; else lost.push(p.name); return; }
  const xml = await get(`${DM}/${set}.xml`, "text"), full = xml && section(xml); if (!full) { lost.push(p.name); return; }
  out[p.name.toLowerCase()] = { full, date: xml.match(/<effectiveTime\b[^>]*value="(\d{8})/)?.[1], url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${set}`, route: [...new Set([...xml.matchAll(/<routeCode\b[^>]*displayName="([^"]+)"/g)].map((m) => m[1]))][0] ?? null };
});
await writeFile(at("generated/uses.json"), JSON.stringify(out, Object.keys(out).sort().concat("full", "date", "url", "route"), 1) + "\n");
console.log(`${Object.keys(out).length} approved uses added from DailyMed${lost.length ? `; none found for ${lost.join(", ")}` : ""}`);
