import picked from "@/data/watch.json";
import seen from "@/data/generated/watch.json";
import { ctgov, fmt } from "@/lib/data";
/** Other companies' drugs in trials for the same disease. Names are picked by hand; dates come from the trial registry. */
export type Watch = { name: string; company: string; type: string; phase: string; when: string; url: string };
export const WATCH: Record<string, Watch[]> = Object.fromEntries(Object.entries(picked).map(([ind, xs]) => [ind, xs.map(({ nct, ...x }) => ({ ...x, when: fmt((seen as Record<string, { date: string | null }>)[nct]?.date), url: ctgov(nct) }))]));
