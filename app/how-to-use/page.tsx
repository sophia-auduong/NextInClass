import type { Metadata } from "next";
import Link from "next/link";
import { Out } from "@/components/App";
import { COMPANIES, PULLED } from "@/lib/companies";
import { AREAS, DRUGS, REFRESHED } from "@/lib/data";
export const metadata: Metadata = { title: "How to use this" };
const day = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const Rows = ({ rows }: { rows: [string, React.ReactNode][] }) => <dl className="facts">{rows.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>;
/** Explains the search, the labels and the sources, in that order. Linked from the front page and every footer. */
export default function Page() {
  const diseases = AREAS.filter((a) => a.slug !== "ibd");
  return (
    <div className="guide">
      <h1>How to use this</h1>
      <p className="lede">Look up a pharma company, disease or drug before an interview, and see where each fact comes from.</p>

      <section><h2>What to search</h2>
        <Rows rows={[
          ["A company", <>What it sells, what’s new, its top US sellers and what’s in trials. Try <Link href="/company/abbvie/">AbbVie</Link>, or <Link href="/companies/">compare all {COMPANIES.length}</Link>.</>],
          ["A disease", <>The drugs on the market and the ones coming. The fullest pages are {diseases.map((a, i) => <span key={a.slug}>{i ? (i === diseases.length - 1 ? " and " : ", ") : ""}<Link href={`/area/${a.slug}/`}>{a.title.toLowerCase().replace("crohn", "Crohn")}</Link></span>)}.</>],
          ["A drug", <>What it does, how it’s taken and its competitors. Brand and generic names both work. {DRUGS.length} drugs have full profiles, such as <Link href="/drug/skyrizi/">Skyrizi</Link>.</>],
        ]} />
      </section>

      <section><h2>What the labels mean</h2>
        <Rows rows={[
          ["Differentiator", "What makes a drug different from its competitors."],
          ["Considerations", "What a result or claim doesn’t prove, or a risk to know about."],
          ["New indication", "The FDA approved the drug for another disease or a new role."],
          ["Expanded indication", "The same disease, but more patients or a new combination."],
          ["Patent cliff", "Sales at risk once patents end and cheaper copies can follow."],
          ["The dots", "Each dot is 1 person in 100. Filled dots reached the trial’s goal."],
          ["Live and unreviewed", "Built on the spot from public databases. Nobody has checked it, so open the source before you quote it."],
        ]} />
      </section>

      <section><h2>Where the facts come from</h2>
        <p>Tap “Show sources” on a page to see the links.</p>
        <Rows rows={[
          ["Approved uses and safety", <><Out href="https://dailymed.nlm.nih.gov/dailymed/">FDA drug labels</Out> and <Out href="https://www.fda.gov/drugs">FDA approval records</Out></>],
          ["Trials", <><Out href="https://clinicaltrials.gov/">ClinicalTrials.gov</Out>, the US government’s trial registry</>],
          ["Trial results", <>FDA labels and papers on <Out href="https://pubmed.ncbi.nlm.nih.gov/">PubMed</Out>, or a company press release if neither has them</>],
          ["Sales and patents", "Company annual reports and results. A few patent and launch dates come from trade news."],
          ["Biosimilars", <>The <Out href="https://www.fda.gov/drugs/biosimilars/biosimilar-product-information">FDA’s biosimilar list</Out></>],
          ["Diseases", <>Research papers, the <Out href="https://www.niddk.nih.gov/">NIH</Out> and <Out href="https://medlineplus.gov/">MedlinePlus</Out></>],
          ["Drug types", <><Out href="https://www.ebi.ac.uk/chembl/">ChEMBL</Out> and the <Out href="https://evsexplore.semantics.cancer.gov/evsexplore/">National Cancer Institute</Out></>],
        ]} />
        <p>Trials and labels were last pulled on {day(REFRESHED)}, and company pages on {day(PULLED)}. Short summaries were drafted with AI, then reviewed before they went on the site.</p>
      </section>

      <section><h2>What it doesn’t cover</h2>
        <ul>
          <li>Drug prices or insurance coverage.</li>
          <li>Approvals outside the US.</li>
          <li>Which drug works best. Results from different trials can’t be ranked against each other.</li>
          <li>Medical or investment advice.</li>
        </ul>
      </section>
    </div>
  );
}
