// What kind of medicine a drug is (small molecule, monoclonal antibody and so on).
// Order of trust: our reviewed list, the ending of the official drug name, the FDA label, the NCI dictionary, then ChEMBL. Null when none of them says.
const PAYLOAD = /vedotin|deruxtecan|emtansine|ozogamicin|mafodotin|govitecan|tesirine|ravtansine|tirumotecan|brengitecan|adizutecan|pelidotin|rezetecan|samrotecan|ixuvatamab|[a-z]+tecan\b.*mab|mab [a-z]*(?:tecan|tansine|dotin|sirine|micin)/i;
const RULES = [
  [/vaccine/i, "Vaccine"], [/\b\w+bart cafraglutide/i, "Antibody-peptide conjugate"], [/captad/i, "RNA aptamer"], [/\b(?:dula|albi)glutide\b|\b\w+fusp\b/i, "Fusion protein"], [PAYLOAD, "Antibody-drug conjugate"],
  [/\b\w+(?:siran)\b/i, "siRNA medicine"], [/\b\w+rsen\b/i, "Antisense medicine"], [/\b\w+(?:parvovec|repvec|gedvec)\b|\b\w+vec\b/i, "Gene therapy"], [/\b\w+(?:leucel|gene \w+cel|temcel)\b/i, "Cell therapy"],
  [/\blutetium|\blu ?177|\bradium|\biobenguane i|\byttrium/i, "Radioactive medicine"], [/\b(?!enfortu)\w+(?:cept)\b/i, "Fusion protein"], [/\b\w+mab\b|\b(?!ointment|treatment)\w+(?:tug|bart|ment|mig)\b/i, "Monoclonal antibody"], [/\binsulin\b/i, "Protein medicine"],
  [/\b(?!\w*nucleotide)\w+(?:closporine?|coplan|glutide|natide|paratide|reotide|relin|relix|actide|tirzepatide|tide)\b|glatiramer|calcitonin|pressin\b|leuprolide|glucagon|corticotropin|pegcetacoplan|kefalin|oxytocin|bivalirudin/i, "Peptide"],
  [/\b\w+(?:grastim|poetin|kinra|leukin|plase|sidase|glucerase|uricase|ase|ermin|tropin|cog|ferol?on)\b|interferon|immune globulin|toxin|albumin|\bfactor\b|pacitan|somatrogon|gonadotropin/i, "Protein medicine"],
  [/\b\w+(?:tinib|ciclib|rasib|lisib|parib|anib|degib|zomib|metinib|sertib|stat|gliptin|gliflozin|glitazone|sartan|pril|olol|dipine|statin|limod|gepant|grel|xaban|buvir|previr|asvir|tegravir|vir|caine|azole|oxacin|cillin|mycin|cycline|prazole|setron|triptan|orexant|degrant|estrant|lutamide|glipron|caftor|ciguat|oxetine|vaptan|asone|olone|onide|terol|tropium|afil|lukast|mustine|tecan|taxel|rubicin|apant|clax|fexor|fenacin|dronate|imod|citinib|trectinib|xetine|dopa|barbital|zepam|zolam|peridone|piprazole|apine)\b/i, "Small molecule"],
];
const NCI = { "small molecule": "Small molecule", "protein degrader": "Small molecule", "monoclonal antibody": "Monoclonal antibody", "protein medicine": "Protein medicine" };
const CHEMBL = { "Small molecule": "Small molecule", Antibody: "Monoclonal antibody", "Antibody drug conjugate": "Antibody-drug conjugate", Protein: "Protein medicine", Enzyme: "Protein medicine", Gene: "Gene therapy", Cell: "Cell therapy" };
const cap = (s) => /^(si|m)RNA/.test(s) ? s : s[0].toUpperCase() + s.slice(1);
const BIO = new Set(["Protein medicine", "Peptide", "Vaccine"]);
const byName = (s) => { const x = s.replace(/\b(?:\w+[- ])?release\b|\bbase\b/gi, " "); return RULES.find(([re]) => re.test(x))?.[1] ?? null; };
/** ChEMBL's molecule type for many names at once. */
export async function chembl(names, get, seen = {}) {
  const out = new Map(Object.entries(seen)), all = [...new Set(names.map((s) => s.toUpperCase()).filter((s) => /^[A-Z0-9 -]{4,60}$/.test(s) && !out.has(s)))], q = Array.from({ length: Math.ceil(all.length / 40) }, (_, i) => all.slice(i * 40, i * 40 + 40));
  await Promise.all(Array.from({ length: 4 }, async () => { for (let b; (b = q.shift());) { const r = await get(`https://www.ebi.ac.uk/chembl/api/data/molecule.json?limit=100&only=pref_name,molecule_type&pref_name__in=${encodeURIComponent(b.join(","))}`).catch(() => null); if (r) for (const s of b) out.set(s, null); for (const m of r?.molecules ?? []) if (CHEMBL[m.molecule_type]) out.set(m.pref_name, CHEMBL[m.molecule_type]); } }));
  return out;
}
/** @param {{names:string[], label?:string, app?:string, nci?:string|null, chem?:string|null}} x */
export function typeOf({ names, brand = "", label = "", how = "", app = "", nci, chem }) {
  const n = names.filter(Boolean).join(" ; "), parts = names.filter(Boolean).at(-1)?.split(/\s*(?:,| and | \/ )\s*/) ?? [];
  if (/^(veklury|vumerity)$/i.test(brand)) return "Small molecule"; // their labels leave out the drug name
  if (/^zilbrysq$/i.test(brand)) return "Peptide";
  let t = byName(n);
  if (/\bCAR[- ]?T\b|genetically modified autologous T cell/i.test(`${label} ${nci ?? ""}`)) return "CAR-T cell therapy";
  if (/\bvaccine\b/i.test(label.slice(0, 160))) return "Vaccine";
  if (!t && /adeno-associated|gene therapy/i.test(label.slice(0, 400))) return "Gene therapy";
  if (!t && /autologous|allogeneic/i.test(label.slice(0, 400)) && /^BLA/.test(app)) return "Cell therapy";
  // The dictionary and label know when an antibody is a more specific kind.
  if (t === "Monoclonal antibody" || t === "Antibody-drug conjugate") { if (nci && /conjugate|bispecific|trispecific|fragment/.test(nci)) return cap(nci); if (t === "Monoclonal antibody" && /\bbispecific\b/i.test(label.slice(0, 400))) return "Bispecific antibody"; if (t === "Monoclonal antibody" && /antibody[- ]drug conjugate|antibody and \w+ inhibitor conjugate/i.test(label.slice(0, 400))) return "Antibody-drug conjugate"; return t; }
  // A pill that mixes several ordinary drugs is still small molecule; a mix of kinds is not one type.
  if (parts.length > 1) { const ks = new Set(parts.map(byName).filter(Boolean)); if (ks.size > 1 && !(ks.size === 2 && ks.has("Protein medicine") && ks.has("Monoclonal antibody"))) t = /^BLA/.test(app) ? "Protein medicine" : null; }
  if (/^BLA/.test(app) && t === "Small molecule") t = null;
  if (nci === "antibody fragment" && !t) nci = null; // code names with this wording are often fusions instead
  if (!t && /\b\w+mab\b[^.]{0,80}monoclonal antibody/i.test(label)) t = "Monoclonal antibody";
  if (!t) { const h = byName(how); if (BIO.has(h) && !/^NDA/.test(app)) t = h; }
  t ??= nci ? NCI[nci] ?? cap(nci) : null;
  if (/^BLA/.test(app) && (t === "Small molecule" || !t)) return chem && chem !== "Small molecule" ? chem : "Biologic";
  // FDA approves ordinary chemical drugs through this route; irons, salts, oils and gland extracts aren't one molecule.
  if (!t && !chem && /^NDA/.test(app)) return /iron|ferric|ferumoxytol|polyethylene|peg-?3350|omega-3|electrolyte|sodium (?:chloride|sulfate|picosulfate)|thyroid|lactic acid|surfactant|laxative/i.test(`${n} ${how} ${label.slice(0, 200)}`) ? null : "Small molecule";
  return t ?? chem ?? null;
}
