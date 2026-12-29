// Builds each company's product and pipeline lists, sorted by therapy area, from ClinicalTrials.gov and FDA labels.
// Sorting is automatic; data/companies.json holds the companies and the hand-made name fixes.
import { readFile, writeFile } from "node:fs/promises";
import { changedUses } from "./label-changes.mjs";
const root = new URL("../", import.meta.url), { companies, names, areas: FORCED, keep, noDate, cber, generics, sets, brandFor } = JSON.parse(await readFile(new URL("data/companies.json", root)));
const CT = "https://clinicaltrials.gov/api/v2/studies?", FDA = "https://api.fda.gov/drug/", VAX = "https://www.fda.gov/vaccines-blood-biologics/vaccines/vaccines-licensed-use-united-states";
async function get(url, text) {
  for (let i = 0; ; i++) try {
    const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`HTTP ${r.status} for ${url.slice(0, 90)}`);
    return await (text ? r.text() : r.json());
  } catch (e) { if (i >= 4) throw e; await new Promise((s) => setTimeout(s, 1200 * 2 ** i)); }
}
async function pool(items, n, fn) { const q = [...items.entries()], out = []; await Promise.all(Array.from({ length: n }, async () => { for (let e; (e = q.shift()); ) out[e[0]] = await fn(e[1]); })); return out; }

// Order matters: a condition goes to the first area it matches.
const AREAS = [
  ["cancer", "Cancer", /cancer|carcino|lymphom|leuk(a)?emi|myeloma|tumou?r|neoplas|malignan|melanom|nsclc|sclc|crpc|csp?c\b|sarcoma|glio|blastoma|myelodysplas|myelofibros|mesotheliom|pdac|waldenstr|polycythemia vera|thrombocyth(a)?emia|macroglobulin|car-t|desmoid|mastocytosis|al amyloid|light.chain|neurofibrom|cytokine release|histiocyt|gastric$/i],
  ["immunology", "Immunology", /psoria|crohn|colitis|inflammatory bowel|rheumatoid|idiopathic arthrit|lupus erythem|lupus(?! neph)|atopic|eczema|hidraden|vitiligo|alopecia|urticari|sj(o|ö)gren|spondyl|sinusit|rhinitis|nasal polyp|allerg|celiac|scleroderma|systemic sclerosis|myositis|vasculit|arteritis|pemphig|prurig|pruritus|still.?s|beh(c|ç)et|igg4|polymyalgia|esophagitis/i],
  ["neuroscience", "Brain and nerves", /multiple sclerosis|alzheimer|parkinson|migraine|headache|epilep|seizure|schizo|bipolar|depress|psychos|psychot|autis|adhd|attention deficit|insomnia|narcolep|sleep(?! apn)|huntington|amyotrophic|spinal muscular|atrophy, spinal|myasthen|neuropath|neuromyel|encephal|dementia|cognitive|\bpain\b|sciatica|radiculop|tremor|dystoni|spastic|cidp|demyelinat|duchenne|muscular dystroph|myotonic|friedreich|ataxi|anxiety|stress disorder|addict|alcohol use|alcoholism|opioid|smoking|angelman|dravet|lennox|rett\b|fibromyal|hypersomn|guillain|tardive|agitation|restless|\bmog\b|facioscap|niemann/i],
  ["eye", "Eye", /macular|retin(a|o|al|itis)\b|retinopath|uveiti|dry eye|glaucoma|ocular|ophthalm|thyroid eye|presbyop|myopia|geographic atrophy|stargardt|blephar|conjunctiv|keratitis|optic neur|\bamd\b|namd/i],
  ["respiratory", "Lungs", /asthma|copd|pulmonary disease|bronchi|pulmonary fibros|interstitial lung|cystic fibros|respiratory distress|chronic cough|emphysema|alpha.?1.antitryp|bronchopulm/i],
  ["infection", "Infections and vaccines", /\bhiv|hepatitis [bcd]|infect|influenza|covid|sars-cov|pneumoc|meningo|immuni[sz]ation|vaccin|rsv|syncytial|herpes|zoster|cytomegal|malaria|tubercul|sepsis|bacter|candid|fung|difficile|dengue|papilloma|pertussis|tetanus|diphther|polio|measles|varicella|rotavirus|lyme|pneumonia|\baids\b|metapneumo|chagas|leishman|trypanos|\bflu\b|diarrh|wart/i],
  ["blood", "Blood", /h(a)?emophil|sickle|thalass|an(a)?emi|thrombocytopeni|h(a)?emoglobinuria|von willebrand|factor (vii|viii|ix|xi|x)\b|h(a)?emolytic|iron (defic|overload)|bleeding|hemorrhagic telang|fetus and newborn|microangiopath|neutropeni/i],
  ["immunology", "Immunology", /arthrit|lupus|dermatitis|eosinophil|graft|transplant|rejection|autoimmun|periodic|sarcoidos|angioedema|type 1 diabetes|lichen|takayasu|immunodefic|purpura|rosacea|acne|vexas/i],
  ["cardiometabolic", "Heart, kidney and metabolism", /diabet|obes|overweight|weight|cardio|heart|hypertens|cholest(?!asis|atic)|lipid|dyslip|atheros|coronary|kidney|renal|nephro|nephrit|iga\b|glomerul|hyperkal|proteinur|\bfsgs\b|\bc3g\b|transthyretin|amyloid|nash|mash|steato|fatty liver|thrombo|embol|stroke|atrial|myocard|vascular|glyc(a)?em|insulin|gout|hyperuric|oxal|hyperphosph|lipoprotein|triglycer|chylomicron|aortic|sleep apn|apol1|thyroid|acromegal|cushing|adrenal|growth|short stature|turner|noonan|\bsga\b|osteopor|endocrin|liver|cirrhos|cholangitis/i],
  ["womens-health", "Women’s and men’s health", /endometrio|fibroid|contracep|menopaus|vasomotor|pregnan|preeclam|vagin|erectile|hypogonad|infertil|menstru|overactive bladder|incontinence|prostatic hyper/i],
  ["aesthetics", "Aesthetics", /glabellar|facial lines|upper facial|canthal|platysma|volume deficit|nasolabial|skin quality|masseter|breast (reconstruct|augment|implant)|submental|scars|wrinkle|eyelash/i],
];
const OTHER = "other", LABELS = Object.fromEntries([...AREAS.map(([id, t]) => [id, t]), [OTHER, "Other"]]);
const areaOf = (list) => { for (const c of list) for (const [id, , re] of AREAS) if (re.test(c)) return id; return OTHER; };
/** The area an FDA label is mostly about. data/companies.json corrects the ones this gets wrong. */
function labelAreas(name, text) {
  if (FORCED[name]) return FORCED[name];
  const t = text.split(/limitations? of use/i)[0], n = {};
  for (const [id, , re] of AREAS) n[id] = (n[id] ?? 0) + [...t.matchAll(new RegExp(re.source, "gi"))].length;
  const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return [top[1] ? top[0] : OTHER];
}

const SKIP = /placebo|sham\b|vehicle|saline|standard.of.care|\bsoc\b|usual care|supportive|background|rescue|dummy|matching|comparator|questionnaire|biospecimen|acetaminophen|paracetamol|diphenhydramine|antihistamine|corticosteroid|steroid|folic acid|vitamin|receptor antagonist|best available|eye drops|artificial tears|chemotherapy|radiation|contraceptive|physician|investigator|antidepressant|nrti|topical|emollient|dextrose|epinephrine|granulocyte|g-csf|control\b|juv(é|e)derm|therapy$|laboratory assess/i;
const GENERIC = new Set("dexamethasone carboplatin paclitaxel cisplatin pemetrexed gemcitabine docetaxel fluorouracil 5-fluorouracil 5-fu capecitabine oxaliplatin irinotecan leucovorin levoleucovorin folinic etoposide topotecan cyclophosphamide doxorubicin epirubicin vincristine prednisone prednisolone methylprednisolone hydrocortisone fludrocortisone fludarabine bendamustine cytarabine daunorubicin idarubicin azacitidine decitabine methotrexate melphalan busulfan lenalidomide bortezomib rituximab bevacizumab trastuzumab nab-paclitaxel nab- letrozole anastrozole exemestane fulvestrant tamoxifen goserelin leuprolide leuprorelin abiraterone temozolomide vinorelbine eribulin tacrolimus mycophenolate cyclosporine ciclosporin sirolimus metformin atorvastatin rosuvastatin levothyroxine aspirin clopidogrel warfarin enoxaparin heparin lidocaine pregabalin gabapentin ibuprofen filgrastim pegfilgrastim cabazitaxel bcg mesna ezetimibe allopurinol colchicine insulin tocilizumab adalimumab ranibizumab aflibercept interferon ramucirumab mitoxantrone cladribine clofarabine asparaginase pegaspargase mercaptopurine thioguanine tretinoin imatinib azathioprine hydroxychloroquine trifluridine pegylated liposomal pld levofolinate levofolinic bleomycin dacarbazine ifosfamide lurbinectedin mitomycin thiotepa chlorambucil hydroxyurea amrubicin s-1 nedaplatin megestrol".split(" "));
const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const tidy = (s) => s.replace(/[®™©]/g, "").replace(/\([^)]*\)?/g, " ").replace(/\b\d+([.,]\d+)?\s?(mg|mcg|µg|μg|g|ml|iu|units?)\b.*$/i, "").replace(/\b(dose|arm|cohort|group|part|regimen|formulation|formulated|coformulated|co-formulation|isa|phase)\b.*$/i, "")
  .replace(/\b(oral|tablets?|capsules?|injections?|injectable|solution|suspension|subcutaneous|intravenous|infusion|sc|iv|q\d+w|low|high|medium|monotherapy|film-coated|for|inhaler|cream|ointment|autoinjector|prefilled|syringe|pen)\b(?!-)/gi, " ").replace(/\s+/g, " ").replace(/^[\s,;:/+-]+|[\s,;:/+-]+$/g, "").trim();
const FIX = new Map(Object.entries(names).map(([k, v]) => { const [n, who] = k.split("@"); return [`${key(n)}@${who ?? ""}`, v]; }));
const nice = (s) => s.toLowerCase().replace(/(^|[\s(-])[a-z]/g, (x) => x.toUpperCase()).replace(/I\.v\./, "IV").replace("S/d", "S/D").replace(/\b(Odt|Xr|Er|Hct|Hd|Iv|Sq|Lar|Hfa|Xl|Sr|Ls|Rt|Pvzy)\b/g, (x) => x.toUpperCase());
/** "KEYTRUDA" and "HUMALOG KWIKPEN" to a brand name a reader knows. */
const brandOf = (s) => nice(s.replace(/\([^)]*\)|\b(liquid erc|ejfv|immediate release|(?<=bixlenvo )sunlenca|kwikpen|solostar|starter pack|7-day|flextouch|extended[- ]release|delayed[- ]release|for injection|autoinjector|respules|aerosphere|prefilled syringe|diskus|pen)\b/gi, "").replace(/\s+/g, " ").trim());
const salt = /\b(hydrochloride|sodium|tosylate|mesylate|maleate|phosphate|calcium|acetate|succinate|fumarate|besylate|bromide|tartrate|citrate|sulfate|dimaleate|disoproxil|alafenamide|decanoate|potassium|hemihydrate|monohydrate|anhydrous|medoxomil)\b/gi;

const FIELDS = "NCTId,PrimaryCompletionDate,Phase,Condition,InterventionType,InterventionName,InterventionOtherName,ConditionMeshTerm,ConditionAncestorTerm";
async function pull(c) {
  const trials = [], labels = new Map(); let tok;
  do {
    const r = await get(CT + new URLSearchParams({ "filter.advanced": `AREA[Phase](PHASE2 OR PHASE3) AND (${c.trials.map((x) => `AREA[LeadSponsorName]"${x}"`).join(" OR ")})`, "filter.overallStatus": "RECRUITING|ACTIVE_NOT_RECRUITING|NOT_YET_RECRUITING|ENROLLING_BY_INVITATION", pageSize: "1000", fields: FIELDS, ...(tok ? { pageToken: tok } : {}) }));
    trials.push(...r.studies); tok = r.nextPageToken;
  } while (tok);
  const add = (l) => { const o = l.openfda ?? {}; labels.set(`${l.set_id} ${l.want ?? ""}`, { set: l.set_id, at: l.effective_time, brand: l.want ?? o.brand_name?.[0], generic: o.generic_name?.[0] ?? "", uses: (l.indications_and_usage ?? []).join(" "), changes: (l.recent_major_changes ?? []).join(" ") }); };
  if (c.labels.length) for (let s = 0; ; s += 100) {
    const r = await get(`${FDA}label.json?limit=100&skip=${s}&search=${encodeURIComponent(`openfda.manufacturer_name:(${c.labels.map((x) => `"${x}"`).join(" OR ")}) AND (openfda.application_number:NDA* OR openfda.application_number:BLA*)`)}`);
    (r?.results ?? []).forEach(add);
    if (!r || s + 100 >= r.meta.results.total) break;
  }
  // Brands sold with a partner, or missing the maker's name in the FDA file.
  // "sets" pins the FDA label when two products share a name, such as Ozempic the shot and Ozempic the pill.
  await Promise.all(c.extra.map(async (b) => {
    const all = (await Promise.all((sets[b] ? [`set_id:"${sets[b]}"`] : [`openfda.brand_name:"${b}"`, `spl_product_data_elements:"${b}"`]).map((q) => get(`${FDA}label.json?limit=20&search=${encodeURIComponent(q)}`)))).flatMap((r) => r?.results ?? []);
    const newest = (a) => a.sort((x, y) => y.effective_time.localeCompare(x.effective_time))[0], direct = all.filter((x) => !/repack|a-s medication|aphena|henry schein|quality care|bryant|nucare|proficient|direct_rx|physicians total/i.test(x.openfda?.manufacturer_name?.[0] ?? "")), l = newest(direct) ?? newest(all);
    if (l) add({ ...l, want: b }); else console.warn(`no FDA label found for ${b} (${c.name})`);
  }));
  return { trials, labels: [...labels.values()].filter((l) => l.brand && (keep.includes(l.brand.toUpperCase()) || key(l.brand) !== key(l.generic)) && !/^kit for|insulin (lispro|aspart|degludec|glargine|diluting)/i.test(l.brand)) };
}
const raw = await pool(companies, 5, pull);
const vaxPage = (await get(VAX, true)).replace(/<[^>]*>/g, " ").toLowerCase();

// First US approval of each brand: the earliest of its applications.
const brands = [...new Set(raw.flatMap((r) => r.labels.map((l) => brandOf(l.brand))))].filter((b) => !noDate.includes(b)), when = new Map();
await pool(Array.from({ length: Math.ceil(brands.length / 25) }, (_, i) => brands.slice(i * 25, i * 25 + 25)), 5, async (b) => {
  const r = await get(`${FDA}drugsfda.json?limit=1000&search=${encodeURIComponent(`products.brand_name:(${b.map((x) => `"${x}"`).join(" OR ")}) AND (application_number:NDA* OR application_number:BLA*)`)}`);
  for (const a of r?.results ?? []) {
    const d = (a.submissions ?? []).filter((s) => s.submission_type === "ORIG" && s.submission_status === "AP").map((s) => s.submission_status_date).sort()[0];
    if (d) for (const n of new Set((a.products ?? []).map((p) => key(brandOf(p.brand_name))))) if (!when.has(n) || d < when.get(n)) when.set(n, d);
  }
});
const owners = new Map();
companies.forEach((c, i) => raw[i].labels.forEach((l) => [l.generic, l.brand].forEach((g) => { const k = key((g ?? "").split(/ and |,|-[a-z]{4}\b/i)[0].replace(salt, "")); if (k.length > 4) owners.set(k, (owners.get(k) ?? new Set()).add(c.name)); })));

const today = new Date().toLocaleDateString("en-CA"), yearAgo = `${+today.slice(0, 4) - 1}${today.slice(4)}`, out = {};
companies.forEach((c, ci) => {
  // Products
  const products = new Map(), own = new Map();
  for (const l of raw[ci].labels) {
    const b = brandOf(l.brand), d = when.get(key(b)) ?? null, p = products.get(b);
    for (const g of [l.generic, l.generic.replace(/-[a-z]{4}\b/i, ""), l.generic.replace(/-[a-z]{4}\b/i, "").replace(salt, ""), l.brand, b]) if (key(g).length > 3 && !own.has(key(g))) own.set(key(g), b);
    if (!p || l.uses.length > p.uses.length) products.set(b, { name: b, generic: l.generic.toLowerCase(), uses: l.uses, changes: l.changes, approved: d, url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${l.set}` });
  }
  // Cell therapies, gene therapies and vaccines aren't in the FDA's drug approvals file, so data/companies.json dates them by hand.
  const byHand = cber.filter((x) => x.company === c.name);
  for (const x of byHand) if (x.uses && !products.has(x.name)) { products.set(x.name, { name: x.name, generic: x.generic, uses: x.uses, changes: "", approved: x.approved, url: x.url }); own.set(key(x.name), x.name); own.set(key(x.generic), x.name); }
  const marketed = [...products.values()].map(({ uses, changes, ...p }) => { const changed = changedUses(changes, yearAgo); return { ...p, ...(changed.length && { changed }), partner: c.partner[p.name] ?? null, areas: labelAreas(p.name, uses) }; });
  for (const v of c.vaccines) { if (!vaxPage.includes(v.toLowerCase())) throw new Error(`${v} is not on the FDA vaccine list`); marketed.push({ name: v, generic: "vaccine", approved: null, url: VAX, partner: c.partner[v] ?? null, areas: ["infection"] }); own.set(key(v), v); }
  for (const x of byHand) { const p = marketed.find((m) => m.name === x.name); if (!p) throw new Error(`${x.name} is dated by hand but not listed for ${c.name}`); p.approved ??= x.approved; p.url = x.url; p.generic ||= x.generic ?? ""; }
  for (const p of marketed) if (generics[p.name]) p.generic = generics[p.name]; // labels that leave the generic name out of their data

  // Pipeline
  const code = new RegExp(`^(${c.code})`), items = [], fix = (s) => FIX.get(`${key(s)}@${c.name}`) ?? FIX.get(`${key(s)}@`);
  for (const t of raw[ci].trials) {
    const p = t.protocolSection, conds = p.conditionsModule?.conditions ?? [], m = t.derivedSection?.conditionBrowseModule ?? {}, area = areaOf([...conds, ...(m.meshes ?? []).map((x) => x.term), ...(m.ancestors ?? []).map((x) => x.term)]);
    const list = (p.armsInterventionsModule?.interventions ?? []).filter((i) => /DRUG|BIOLOGICAL|GENETIC|COMBINATION/.test(i.type) && !SKIP.test(i.name)).flatMap((i) => {
      const whole = tidy(i.name), parts = fix(whole) !== undefined ? [whole] : i.name.split(/\s*\+\s*|\s+(?:and|with|plus)\s+/i).map(tidy);
      return parts.map((name) => ({ name, alt: parts.length > 1 ? [] : (i.otherNames ?? []).flatMap((o) => o.split(/[,;]/)).map(tidy).filter((o) => o.length > 3 && !/ and | with |\+/.test(o)) }));
    }).filter((i) => i.name.length > 2 && !GENERIC.has(i.name.toLowerCase().split(/[ /]/)[0]));
    list.forEach((i, n) => {
      const f = fix(i.name); if (f === "") return;
      const keys = [i.name, ...i.alt, ...(f ? [f] : [])].map(key).filter((k) => !GENERIC.has(k)), ours = keys.some((k) => own.has(k)), other = keys.some((k) => owners.has(k) && !owners.get(k).has(c.name));
      if (ours || (!other && (f || n === 0 || keys.some((k) => code.test(k))))) items.push({ keys, name: f || i.name, fixed: !!f, brand: (f && own.get(key(f))) || keys.map((k) => own.get(k)).find(Boolean) || null, area: area === OTHER ? areaOf([f || i.name]) : area, cond: conds.find((x) => !/healthy|parent protocol/i.test(x)) ?? "Not stated", phase: p.designModule.phases.includes("PHASE3") ? 3 : 2, date: p.statusModule.primaryCompletionDateStruct?.date ?? null, nct: p.identificationModule.nctId });
    });
  }
  // One entry per drug, however its trials spell it.
  const groups = [];
  for (const i of items) {
    const ks = [...i.keys, ...(i.brand ? [key(i.brand)] : [])], hit = groups.filter((g) => ks.some((k) => g.keys.has(k))), g = hit[0] ?? { keys: new Set(), items: [] };
    if (!hit[0]) groups.push(g);
    for (const h of hit.slice(1)) { h.keys.forEach((k) => g.keys.add(k)); g.items.push(...h.items); groups.splice(groups.indexOf(h), 1); }
    ks.forEach((k) => g.keys.add(k)); g.items.push(i);
  }
  const count = (a) => { const m = new Map(); a.forEach((x) => m.set(x, (m.get(x) ?? 0) + 1)); return [...m].sort((x, y) => y[1] - x[1]); };
  const pipeline = groups.flatMap((g) => {
    const brand = g.items.find((i) => i.brand)?.brand ?? null, fixed = g.items.find((i) => i.fixed)?.name;
    const best = brand ?? fixed ?? count(g.items.map((i) => i.name)).sort((a, b) => /\d/.test(a[0]) - /\d/.test(b[0]) || b[1] - a[1])[0][0];
    const label = /^[a-z]{4}/.test(best) && !/^alt[A-Z]/.test(best) ? best[0].toUpperCase() + best.slice(1) : best, by = Map.groupBy(g.items, (i) => i.area);
    return [...by].map(([area, l]) => {
      const seen = new Map(); l.forEach((i) => { const k = key(i.cond); if (!seen.has(k)) seen.set(k, i.cond.replace(/\s*\([^)]*\)/g, "").trim()); });
      const next = l.filter((i) => i.date && i.date >= today.slice(0, i.date.length)).sort((a, b) => a.date.localeCompare(b.date))[0], top = l.filter((i) => i.phase === 3)[0] ?? l[0];
      // One ingredient, two brands: name the brand sold for this kind of disease, such as Piqray for cancer and Vijoice for overgrowth.
      const sold = brandFor[label]?.[area] ?? label;
      return { name: sold, approved: !!brand && products.has(brand) || c.vaccines.includes(brand), area, phase: Math.max(...l.map((i) => i.phase)), trials: new Set(l.map((i) => i.nct)).size, uses: [...seen.values()], next: next?.date ?? null, nct: (next ?? top).nct, alt: [...g.keys] };
    });
  }).sort((a, b) => b.phase - a.phase || b.trials - a.trials || a.name.localeCompare(b.name));
  out[c.name] = { products: marketed.sort((a, b) => (b.approved ?? "").localeCompare(a.approved ?? "") || a.name.localeCompare(b.name)), pipeline };
});
const short = Object.entries(out).filter(([, v]) => !v.products.length && !v.pipeline.length).map(([k]) => k);
if (short.length) throw new Error(`nothing came back for ${short.join(", ")}`);
await writeFile(new URL("data/generated/companies.json", root), JSON.stringify({ refreshed: today, areas: LABELS, companies: out }) + "\n");
console.log(`${companies.length} companies, ${Object.values(out).reduce((n, v) => n + v.products.length, 0)} products, ${Object.values(out).reduce((n, v) => n + v.pipeline.length, 0)} pipeline entries saved`);
