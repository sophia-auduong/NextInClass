// What each company-listed drug is and is made of, read from the National Cancer Institute's free drug dictionary (NCI Thesaurus).
// Only looks up names it hasn't seen; add --all to redo everything (about 4 minutes).
import { readFile, writeFile } from "node:fs/promises";
import { parse } from "./read-definition.mjs";
const at = (f) => new URL(`../data/generated/${f}`, import.meta.url), j = async (f, d) => JSON.parse(await readFile(at(f), "utf8").catch(() => d));
const { companies } = await j("companies.json", "{}"), all = process.argv.includes("--all"), old = all ? {} : await j("made.json", "{}"), out = {};
const saved = process.argv.find((a) => a.startsWith("--defs="))?.slice(7), defs = saved ? JSON.parse(await readFile(saved, "utf8")) : null;
const names = new Map();
for (const c of Object.values(companies)) for (const p of [...c.products, ...c.pipeline]) if (!names.has(p.name)) names.set(p.name, p.generic ?? c.products.find((x) => x.name === p.name)?.generic ?? p.name);
const API = "https://api-evsrest.nci.nih.gov/api/v1/concept/ncit/search?", todo = [];
for (const [n, g] of names) { const k = n.toLowerCase(); if (defs) { const x = defs[n], r = x && parse(x.def); out[k] = r ? { ...r, c: x.code } : null; } else if (k in old) out[k] = old[k]; else todo.push([k, n, g]); }
let failed = 0;
await Promise.all(Array.from({ length: 12 }, async () => {
  for (let e; (e = todo.shift());) {
    const [k, n, g] = e; let r = null, ok = true;
    for (const t of new Set([n, g.replace(/-[a-z]{4}$/, "")].map((s) => s.replace(/\s*\([^)]*\)/g, "").trim()).filter((s) => s.length > 2))) {
      try {
        const a = await fetch(API + new URLSearchParams({ term: t, type: "match", include: "definitions", pageSize: "3" }), { signal: AbortSignal.timeout(20000) });
        if (!a.ok) throw new Error(a.status);
        const x = (await a.json()).concepts?.find((c) => c.definitions?.some((d) => d.source === "NCI")), p = x && parse(x.definitions.find((d) => d.source === "NCI").definition);
        if (p) { r = { ...p, c: x.code }; break; }
      } catch { ok = false; }
    }
    if (r || ok) out[k] = r; else failed++;
  }
}));
await writeFile(at("made.json"), JSON.stringify(Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b))), null, 0).replace(/,"/g, ',\n"') + "\n");
console.log(`${Object.values(out).filter(Boolean).length} of ${names.size} drugs described${failed ? `, ${failed} lookups failed; run again` : ""}`);
