/** Months in which a label's "Recent Major Changes" list says its approved uses changed. A change can be a new use, a wider one, a removal or rewording. */
export function changedUses(text, since) {
  const out = new Set(), rx = /Indications?\s*(?:and|&)\s*Usage((?:(?!Dosage|Warnings|Boxed|Contra|Indication).)*?)((?:\d{1,2}\/\d{4}(?:,\s*)?)+)/gi;
  for (const m of (text ?? "").replace(/\s+/g, " ").matchAll(rx)) for (const d of m[2].matchAll(/(\d{1,2})\/(\d{4})/g)) { const k = `${d[2]}-${d[1].padStart(2, "0")}`; if (k >= since) out.add(k); }
  return [...out].sort().reverse();
}
