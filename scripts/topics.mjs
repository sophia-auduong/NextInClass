// Pulls short plain-language disease descriptions from NIH's MedlinePlus, for the live search pages.
import { writeFile } from "node:fs/promises";
const TERMS = ["health", "disease", "disorder", "cancer", "syndrome", "infection"];
const plain = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ");
const strip = (s) => plain(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").replace(/ ([,.;:?!)])/g, "$1").trim();
const field = (d, n) => [...d.matchAll(new RegExp(`<content name="${n}">([\\s\\S]*?)</content>`, "g"))].map((m) => plain(m[1]).replace(/<\/?span[^>]*>/g, ""));
async function pull(term) {
  for (let i = 0; ; i++) try {
    const r = await fetch(`https://wsearch.nlm.nih.gov/ws/query?db=healthTopics&retmax=1500&term=${term}`, { signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } catch (e) { if (i >= 3) throw e; await new Promise((s) => setTimeout(s, 1000 * 2 ** i)); }
}
/** The first one or two sentences of the first paragraph. */
function brief(html) {
  const p = strip(html.match(/<p>([\s\S]*?)<\/p>/)?.[1] ?? html), s = p.match(/[^.!?]+[.!?]+(?=\s|$)/g)?.map((x) => x.trim()) ?? [];
  return s.length > 1 && s[0].length + s[1].length < 190 ? `${s[0]} ${s[1]}` : s[0] ?? null;
}
const out = new Map();
for (const xml of await Promise.all(TERMS.map(pull))) for (const [, url, d] of xml.matchAll(/<document [^>]*url="([^"]+)"[^>]*>([\s\S]*?)<\/document>/g)) {
  const text = brief(field(d, "FullSummary")[0] ?? ""), t = strip(field(d, "title")[0] ?? "");
  if (text && t && url.startsWith("https://medlineplus.gov/") && !url.includes("/spanish/")) out.set(url, { t, a: [...new Set([...field(d, "altTitle"), ...field(d, "mesh")].map(strip))].filter((x) => x !== t), s: text, u: url });
}
if (out.size < 800) throw new Error(`only ${out.size} topics came back`);
await writeFile(new URL("../data/generated/topics.json", import.meta.url), JSON.stringify([...out.values()].sort((a, b) => a.t.localeCompare(b.t))) + "\n");
console.log(`${out.size} NIH topics saved`);
