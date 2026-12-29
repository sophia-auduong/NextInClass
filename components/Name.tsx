import { generic } from "@/lib/generic";
/** "Litfulo (ritlecitinib)": the brand, then the generic name in parentheses. A drug with no brand yet shows its one name. */
export default function Name({ n, g }: { n: string; g?: string | null }) { const x = generic(n, g); return <>{n}{x && <span className="gen"> ({x})</span>}</>; }
