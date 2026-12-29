// Competitor lists: every entry is well formed, and brands whose rivals are well known still match.
import { readFile } from "node:fs/promises";
const { brands, coming, diseases } = JSON.parse(await readFile(new URL("../data/generated/rivals.json", import.meta.url))), bad = [], by = new Map(brands.map((b) => [b.n.toLowerCase(), b]));
if (by.size !== brands.length) bad.push("a brand is listed twice");
for (const b of brands) if (!b.n || !b.c || !b.d.length || b.d.some((d) => !diseases[d]) || !/^([\w-]{36}|https:\/\/www\.fda\.gov\/.+)$/.test(b.u) || (b.of && !by.has(b.of.toLowerCase()))) bad.push(`${b.n}: missing or invalid details`);
for (const b of brands) if (b.m === "CAR-T cell therapy" && b.f !== "Single dose") bad.push(`${b.n}: a CAR-T is a single dose, not "${b.f}"`);
// A firm that only repacks a drug should never show as its company.
for (const b of brands) if (/A-S Medication|Proficient|Northstar|Cordavis|RemedyRepack|Henry Schein|Quality Care|NuCare|Bryant|Physicians Total|H\.?J\.? Harkins|Direct_?Rx|Aphena|Dispensing/i.test(b.c)) bad.push(`${b.n}: ${b.c} only repacks it. Add the real company to "makers" in data/companies.json`);
// The FDA's list decides what counts as a biosimilar. Zymfentra and Lytenava share an ingredient with an older brand but were approved as new drugs.
const bio = JSON.parse(await readFile(new URL("../data/generated/biosimilars.json", import.meta.url), "utf8")), copies = Object.values(bio.list).flat(), named = new Set(copies.flatMap((x) => x.n.toLowerCase().split(" and ")));
if (!/^\d{4}-\d\d-\d\d$/.test(bio.asOf) || copies.some((x) => !x.n || !x.g || !/^\d{4}-\d\d$/.test(x.a))) bad.push("Biosimilars: missing or invalid details");
for (const [o, n] of [["Humira", 10], ["Stelara", 8], ["Remicade", 4], ["Tysabri", 1], ["Prolia", 11]]) if ((bio.list[o]?.length ?? 0) < n) bad.push(`${o}: should have at least ${n} biosimilars`);
for (const x of ["zymfentra", "lytenava"]) if (named.has(x) || by.get(x)?.of) bad.push(`${x}: is not a biosimilar`);
for (const b of brands) if (b.of && ![b.n, b.n.split(" ")[0]].some((n) => named.has(n.toLowerCase()))) bad.push(`${b.n}: is not on the FDA's biosimilar list`);
for (const p of coming) if (![2, 3].includes(p.p) || !/^NCT\d{8}$/.test(p.u) || p.d.some((d) => !diseases[d])) bad.push(`${p.n}: missing or invalid details`);
/** brand, disease, same target, different target, must not be there */
const KNOWN = [
  ["Dupixent", "severe-asthma", [], ["Fasenra", "Exdensur", "Tezspire", "Xolair"], []], ["Dupixent", "ad", ["Adbry", "Ebglyss"], ["Rinvoq", "Nemluvio"], []],
  ["Exdensur", "severe-asthma", ["Nucala", "Fasenra", "Cinqair"], ["Tezspire", "Dupixent", "Xolair"], ["Symbicort"]], ["Keytruda", "nsclc", ["Opdivo", "Tecentriq", "Imfinzi"], ["Tagrisso"], []], ["Ozempic", "t2d", ["Trulicity", "Mounjaro"], ["Jardiance", "Farxiga", "Actos", "Lantus"], ["Entresto", "Tricor"]], ["Wegovy", "obesity", ["Zepbound"], ["Qsymia"], ["Lovaza"]],
  ["Eliquis", "afib", ["Xarelto"], [], []], ["Tagrisso", "nsclc", ["Gilotrif"], ["Keytruda"], []], ["Ocrevus", "ms", ["Kesimpta", "Briumvi"], ["Tysabri"], ["Ampyra"]], ["Kisqali", "breast-hr", ["Ibrance", "Verzenio"], ["Truqap"], ["Prolia"]], ["Skyrizi", "psoriasis", ["Tremfya", "Ilumya"], ["Cosentyx", "Bimzelx", "Humira"], []], ["Repatha", "cholesterol", ["Praluent", "Leqvio"], ["Nexletol", "Lipitor"], ["Sdamlo", "Zyprexa"]], ["Vabysmo", "wet-amd", ["Eylea"], [], []], ["Darzalex", "myeloma", ["Sarclisa"], ["Tecvayli"], []], ["Nurtec ODT", "migraine-prevention", ["Aimovig", "Ajovy"], ["Botox"], ["Relpax"]], ["Trikafta", "cf", ["Kalydeco"], [], ["Brinsupri"]],
];
for (const [n, d, same, other, not] of KNOWN) {
  const b = by.get(n.toLowerCase()); if (!b?.d.includes(d)) { bad.push(`${n}: not listed for ${d}`); continue; }
  for (const x of same) { const r = by.get(x.toLowerCase()); if (!r?.d.includes(d) || !r.t.some((t) => b.t.includes(t))) bad.push(`${n}: ${x} should share its target`); }
  for (const x of other) { const r = by.get(x.toLowerCase()); if (!r?.d.includes(d) || r.t.some((t) => b.t.includes(t))) bad.push(`${n}: ${x} should be a rival with a different target`); }
  for (const x of not) if (by.get(x.toLowerCase())?.d.includes(d)) bad.push(`${n}: ${x} should not be a rival`);
}
for (const x of ["Actos", "Cycloset", "Glucotrol XL"]) if (by.get(x.toLowerCase())?.t.includes("Insulin")) bad.push(`${x}: is not an insulin`);
for (const d of ["hepb", "igan"]) for (const x of ["keytruda", "padcev"]) if (by.get(x)?.d.includes(d)) bad.push(`${x}: wrongly listed for ${d}`);
/** Drug types people know, including names that have fooled the sorter. */
const TYPE = { Exdensur: "Monoclonal antibody", Nucala: "Monoclonal antibody", Darzalex: "Monoclonal antibody", Keytruda: "Monoclonal antibody", Evkeeza: "Monoclonal antibody", Enhertu: "Antibody-drug conjugate", Hemlibra: "Bispecific antibody", Eylea: "Fusion protein", Trulicity: "Fusion protein", Ozempic: "Peptide", Eligard: "Peptide", Lantus: "Protein medicine", Awiqli: "Protein medicine", Leqvio: "siRNA medicine", Spinraza: "Antisense medicine", Zolgensma: "Gene therapy", Kymriah: "CAR-T cell therapy", Gleevec: "Small molecule", Aricept: "Small molecule", Jardiance: "Small molecule", Eliquis: "Small molecule", "Astagraf XL": "Small molecule", Cobenfy: "Small molecule", Trikafta: "Small molecule", Veklury: "Small molecule", Zilbrysq: "Peptide", Lupkynis: "Peptide" };
for (const [n, want] of Object.entries(TYPE)) { const x = by.get(n.toLowerCase()); if (x?.m !== want) bad.push(`${n}: type reads "${x?.m}", should be "${want}"`); }
/** Dosing people know, so a change to the reader can't quietly break it. */
const DOSE = { Exdensur: ["severe-asthma", "Every 6 months"], Nucala: ["severe-asthma", "Every 4 weeks"], Fasenra: ["severe-asthma", "Every 8 weeks"], Tezspire: ["severe-asthma", "Every 4 weeks"], Dupixent: ["ad", "Every 2 weeks"], Ozempic: ["t2d", "Once a week"], Jardiance: ["t2d", "Once a day"], Eliquis: ["afib", "Twice a day"], Keytruda: ["nsclc", "Every 3 or 6 weeks"], Ocrevus: ["ms", "Every 6 months"], Kesimpta: ["ms", "Once a month"], Leqvio: ["cholesterol", "Every 6 months"], Repatha: ["cholesterol", "Every 2 weeks or once a month"], Prolia: ["osteoporosis", "Every 6 months"], Enhertu: ["breast-her2", "Every 3 weeks"], Entresto: ["hf", "Twice a day"], Kisqali: ["breast-hr", "Once a day, 3 weeks on, 1 week off"], Zolgensma: ["sma", "Single dose"], Skyrizi: ["psoriasis", "Every 12 weeks"], Trikafta: ["cf", "Twice a day"], Admelog: ["t2d", "With meals"] };
for (const [n, [d, want]] of Object.entries(DOSE)) { const f = by.get(n.toLowerCase())?.f, got = typeof f === "string" || !f ? f : f[d]; if (got !== want) bad.push(`${n}: dosing reads "${got}", should be "${want}"`); }
bad.forEach((b) => console.error(b));
console.log(`${brands.length} brands' competitor details checked, ${KNOWN.length} known markets and ${Object.keys(DOSE).length} known dosings and ${Object.keys(TYPE).length} known drug types tested, ${bad.length} problems`);
process.exit(bad.length ? 1 : 0);
