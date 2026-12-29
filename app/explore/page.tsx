import { Suspense } from "react";
import LiveSearch from "@/components/LiveSearch";
import { AREA_TITLES, COMPANY_NAMES } from "@/lib/companies";
import { HITS } from "@/lib/data";
import { CROWDS, WRITTEN } from "@/lib/lite";
export const metadata = { title: "Search any disease or drug" };
export default function Page() {
  return <Suspense><LiveSearch written={WRITTEN} crowds={CROWDS} companies={COMPANY_NAMES} areas={AREA_TITLES} hits={HITS.filter((h) => !h.type.startsWith("Company"))} /></Suspense>;
}
