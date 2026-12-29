import data from "@/data/patents.json";

/** `year` is when the main US protection is due to end. `state` covers drugs where it already has. */
type Raw = { name: string; names: string[]; year: number | null; state?: string; range?: string; note?: string; pending?: boolean; from: string };
/** `range` is for drugs where the company lists several later patents but no main one, so no single year is claimed. */
export type Patent = { year: number | null; range: boolean; short: string; /** The year could still move: an extension, lawsuit or FDA decision is undecided. */ pending: boolean; note: string | null; source: string; url: string };
const SOURCES = data.sources as Record<string, { source: string; url: string }>;
const SAID: Record<string, string> = { generics: "Generics on sale", biosimilars: "Biosimilars on sale", ended: "Already ended", open: "Main patent ended" };
/** When a brand's US protection ends, from the company's own report. Null when no year has been confirmed. */
export function patent(...names: (string | null | undefined)[]): Patent | null {
  const ks = names.filter(Boolean).map((n) => n!.trim().toLowerCase()), p = (data.drugs as Raw[]).find((x) => x.names.some((n) => ks.includes(n)));
  return p ? { year: p.year, range: !!p.range, short: p.range ?? (p.state ? SAID[p.state] : String(p.year)), pending: !!p.pending, note: p.note ?? null, ...SOURCES[p.from] } : null;
}
