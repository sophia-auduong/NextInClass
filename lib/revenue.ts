import data from "@/data/revenue.json";

/** `us` holds the US figure. `usOf` says what the US total counts when it isn't all US revenue. */
type Company = { total: number; us?: number; usOf?: string; usSource?: string; usUrl?: string; cur: string; year: string; about?: boolean; source: string; url: string; gap?: string };
type Sales = { company: string; sales: number; change: number | null; us?: number; usChange?: number | null; note?: string; source?: string; url?: string };
export type Revenue = { sold: string; world: boolean; change: number | null; pct: number; share: string; of: string; company: string; line: string; note: string | null; source: string; url: string };
const COMPANIES = data.companies as Record<string, Company>;
/** Figures are stored in millions. */
const money = (cur: string, m: number) => m >= 1e3 ? `${cur}${(m / 1e3).toLocaleString("en-US", { maximumFractionDigits: 1 })} billion` : `${cur}${Math.round(m)} million`;
/** US sales against the company's US total. Falls back to worldwide, and says so, when a company doesn't split it out. */
function build(s: Sales): Revenue {
  const c = COMPANIES[s.company], us = s.us !== undefined, sales = s.us ?? s.sales, change = us ? s.usChange ?? null : s.change, home = us && c.us !== undefined, whole = home ? c.us! : c.total, of = home ? c.usOf ?? "US revenue" : "worldwide revenue", pct = (sales / whole) * 100, about = !home && c.about;
  const move = change === null ? "" : change === 0 ? ", flat on the year before" : change >= 200 ? ", more than triple the year before" : `, ${change > 0 ? "up" : "down"} ${Math.abs(change)}% on the year before`;
  return {
    sold: money(c.cur, sales), world: !us, change, pct, share: pct < 1 ? "Under 1%" : `${about ? "About " : ""}${Math.round(pct)}%`, of, company: s.company,
    line: `${money(c.cur, sales)} ${us ? "in US sales" : "worldwide"}, of ${about ? "about " : ""}${money(c.cur, whole)} ${of}, in ${c.year}${move}.`,
    note: s.note ?? null, source: s.source ?? (us ? c.usSource : undefined) ?? c.source, url: s.url ?? (us ? c.usUrl : undefined) ?? c.url,
  };
}
export function revenue(id: string): { revenue: Revenue | null; noRevenue: string | null } {
  const s = (data.drugs as Record<string, Sales>)[id];
  return { revenue: s ? build(s) : null, noRevenue: (data.missing as Record<string, string>)[id] ?? null };
}
/** A company's yearly revenue, US first, with its source. */
export function companyTotal(name: string) {
  const c = COMPANIES[name];
  if (!c) return null;
  const all = `${c.about ? "About " : ""}${money(c.cur, c.total)}`;
  return c.us === undefined ? { label: "Revenue", text: `${all} worldwide in ${c.year}`, more: "No US total confirmed.", source: c.source, url: c.url, year: c.year }
    : { label: c.usOf ?? "US revenue", text: `${money(c.cur, c.us)} in ${c.year}`, more: `${Math.round((c.us / c.total) * 100)}% of its ${all} worldwide.`, source: c.usSource ?? c.source, url: c.usUrl ?? c.url, year: c.year };
}
/** `out` marks a drug the company sells only outside the US. */
type Other = Sales & { names: string[]; name: string; group?: boolean; out?: boolean };
const OTHERS = (data.others as Other[]).filter((x) => !x.out);
/** Everything we have for one company outside the reviewed lists. A group is several products reported as one line. */
export const sellersOf = (company: string) => OTHERS.filter((s) => s.company === company).map((s) => ({ name: s.name, group: !!s.group || /vaccines$/.test(s.name), revenue: build(s) }));
/** Why a company's list may still miss something big, in its own words. */
export const gapOf = (company: string) => COMPANIES[company]?.gap ?? null;
/** Well-known drugs outside the reviewed lists. Two companies can report the same drug, so pass the company when it is known. */
export function other(q: string, company?: string): Revenue | null {
  const s = OTHERS.filter((x) => x.names.includes(q.trim().toLowerCase()) && (!company || x.company === company)).sort((a, b) => (b.us ?? b.sales) - (a.us ?? a.sales))[0];
  return s ? build(s) : null;
}
