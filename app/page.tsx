import Link from "next/link";
import { Go } from "@/components/App";
import Hills from "@/components/Hills";
import Search from "@/components/Search";
import { HITS } from "@/lib/data";
/** Step 1: pick a company, disease or drug. For a company, next come its therapy areas, then its drugs. */
export default function Home() {
  const firms = HITS.filter((h) => h.type === "Company");
  return (
    <div className="start">
      <div className="hero"><Hills /><h1><span>First in class.</span> <span>Best in class.</span> <span>Next in class.</span></h1>
        <p className="how">The pharma landscape, by company, disease or drug.</p></div>
      <Search hits={HITS} big />
      <Link className="demo" href="/area/psoriasis/">See me in action<Go /></Link>
      <div className="also2"><Link className="allco" href="/companies/">Compare all {firms.length} portfolios<Go /></Link>
      <Link className="allco" href="/how-to-use/">How to use this<Go /></Link></div>
    </div>
  );
}
