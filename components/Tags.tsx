/** Drug type as a colored tag. The words always show, so color is never the only cue. */
const KINDS = [[/vaccine/i, "vax"], [/gene|cell therap|car[- ]?t\b/i, "cell"], [/rna|oligo|antisense|aptamer/i, "rna"], [/peptide/i, "pep"], [/antibod|fusion|protein|insulin|enzyme|biologic|immunoglobulin|hormone/i, "bio"], [/small molecule/i, "small"]] as const;
export const Kind = ({ t }: { t: string }) => <span className={`kind k-${KINDS.find(([re]) => re.test(t))?.[1] ?? "other"}`}>{t}</span>;
/** Red is kept for boxed warnings, always with the icon and a word. */
export const Warn = ({ t = "Yes" }: { t?: string }) => <span className="warn"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2 15 14H1ZM8 6.5v3.5M8 12v.1" /></svg>{t}</span>;
