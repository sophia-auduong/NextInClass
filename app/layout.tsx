import type { Metadata } from "next";
import Link from "next/link";
import { Figtree, Gloock } from "next/font/google";
import App from "@/components/App";
import Top from "@/components/Top";
import { HITS, REFRESHED } from "@/lib/data";
import { LITE } from "@/lib/lite";
import { WATCH } from "@/lib/watch";
import "./globals.css";
const font = Figtree({ subsets: ["latin"] });
const display = Gloock({ subsets: ["latin"], weight: "400", variable: "--display" });
export const metadata: Metadata = { title: { default: "Next in Class", template: "%s | Next in Class" }, description: "Pharma companies’ products and pipelines by therapy area, from public data.", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${font.className} ${display.variable}`}><body><App rows={LITE} watch={WATCH}>
      <Top hits={HITS} />
      <main>{children}</main>
      <footer className="foot"><p>Built from public sources: ClinicalTrials.gov, FDA labels, NIH MedlinePlus, ChEMBL, the National Cancer Institute, published studies and company releases. Trial and label data pulled {REFRESHED}. US approvals only. Not medical or investment advice. <Link href="/how-to-use/">How to use this</Link></p></footer>
    </App></body></html>
  );
}
