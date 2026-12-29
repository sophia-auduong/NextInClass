"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Search from "@/components/Search";
import type { Hit } from "@/lib/data";
/** The first screen has its own search box, so the header only shows one on later screens. */
export default function Top({ hits }: { hits: Hit[] }) {
  const home = usePathname() === "/";
  return <div className="top"><div><Link href="/" className="brand"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4l8 8-8 8M12 4l8 8-8 8" /></svg>Next in Class</Link>{!home && <><nav><Link href="/">New search</Link></nav><Search hits={hits} /></>}</div></div>;
}
