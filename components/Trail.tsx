import Link from "next/link";
/** The way back up: company, then therapy area. */
export default function Trail({ steps, here }: { steps: [string, string][]; here: string }) {
  return <nav className="trail" aria-label="You are here"><ol>{steps.map(([t, href]) => <li key={href}><Link href={href}>{t}</Link></li>)}<li aria-current="page">{here}</li></ol></nav>;
}
