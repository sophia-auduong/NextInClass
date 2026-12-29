import type { Metadata } from "next";
import Landscape from "@/components/Landscape";
import { AREA_TITLES, COMPANIES, PULLED } from "@/lib/companies";
export const metadata: Metadata = { title: "Compare portfolios" };
/** All companies on one page: how many drugs each has in each therapy area. */
export default function Page() {
  const rows = COMPANIES.map((c) => ({ name: c.name, slug: c.slug, sold: Object.fromEntries(c.areas.map((a) => [a.id, a.products.length])), fresh: Object.fromEntries(c.areas.map((a) => [a.id, a.fresh.length])) }));
  return (
    <>
      <h1>Compare portfolios</h1>
      <Landscape rows={rows} areas={Object.entries(AREA_TITLES).filter(([id]) => id !== "other")} />
      <p className="muted">These are drug counts, not sales, and older products count too. Sorted automatically from FDA labels and ClinicalTrials.gov on {PULLED}. A drug used in two areas counts in both.</p>
    </>
  );
}
