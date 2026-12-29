/** "lenacapavir sodium" is said "lenacapavir". Mineral drugs such as potassium chloride keep their full name. */
const SALT = /\s+(?:sodium|hydrochloride|hcl|mesylate|maleate|tartrate|succinate|phosphate|sulfate|fumarate|tosylate|besylate|hydrobromide|bromide|citrate|malate|calcium|potassium|dihydrate|monohydrate|anhydrous)$/i, MINERAL = /^(?:sodium|potassium|calcium|magnesium|lithium|ferric|ferrous|iron|zinc|aluminum|barium|ammonium|copper|selenium)\b/i;
function plain(part: string) { let s = part.trim(); if (MINERAL.test(s)) return s; while (SALT.test(s) && !/^(?:dimethyl|diroximel|monomethyl) fumarate$/i.test(s)) s = s.replace(SALT, ""); return s; }
/** The generic name to show beside a brand, without the FDA's four-letter suffix or the salt. Null when there is none, or it adds nothing. */
export function generic(brand: string, g: string | null | undefined) {
  const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, ""), raw = (g ?? "").replace(/-[a-z]{4}(?=$|,|\/| and | \()/gi, "").replace(/\s+/g, " ").trim();
  // In "factor VIII (recombinant), Fc fusion protein" the comma adds a detail, not a second drug.
  const one = /, ?(?:conjugated|esterified|fc|glycopegylated|porcine|recombinant|human|plasma)\b/i.test(raw), parts = one ? [raw] : raw.split(/,\s*(?:and\s+)?|\s+and\s+/).map(plain).filter(Boolean), kept = parts.filter((p, i) => !parts.some((x, n) => n !== i && (x.length > p.length ? x.split("/").includes(p) : x === p && n < i)));
  const c = kept.length < 2 ? kept[0] ?? "" : kept.length === 2 ? kept.join(" and ") : `${kept.slice(0, -1).join(", ")} and ${kept.at(-1)}`;
  return !c || c === "vaccine" || flat(c) === flat(brand) || c.length > 90 ? null : c;
}
