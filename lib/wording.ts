const JOINS = /\b(?:of|for|in|with|to|who|that|have|are|as|by|the|and|or|following)$/i;
/** Says something complete: not empty, and not cut off at "treatment of". */
export const whole = (s: string | null): s is string => !!s && s.length > 15 && !JOINS.test(s) && !/^(?:the )?treatment of (?:adult |pediatric )?patients$/i.test(s);

/** The short version of a label's approved use: its first sentence, or its opening words plus the bullets under them. */
export function brief(full: string): string | null {
  const plain = full.replace(/\u2011/g, "-").replace(/\s+/g, " ")
    // Pointers to other parts of the label, such as "[see Clinical Studies (14.1)]" and "(1.2)".
    .replace(/\[\s*see\b[^\]]*\]\)?/gi, "").replace(/\(\s*see\b[^()]*(?:\([^()]*\)[^()]*)*\)/gi, "").replace(/\(\s*\d{1,2}(?:\.\d+)?(?:\s*[,&]\s*\d{1,2}(?:\.\d+)?)*\s*\)/g, "")
    .replace(/\s[○◦▪o]\s(?=\S)/g, " • ").replace(/([:;.]|^)\s*\d\s?[.)]\s(?=[A-Z])/g, "$1 • ").replace(/\s+([.,;:)])/g, "$1").replace(/\(\s+/g, "(").replace(/\s+/g, " ").replace(/(?<=[a-z)]{4})\.\s(?=[a-z]{2})/g, "; ").replace(/\s+/g, " ").trim();
  // Many labels say it twice: once in full, and once in a summary that starts "BRAND is a…". Take the first that is complete.
  const brand = plain.match(/^(?:\d[\d.]*\s+)?([A-Z][\w-]{3,})/)?.[1], again = brand && !/^(?:this|these|treatment|when|indicated)$/i.test(brand) ? new RegExp(`\\s(?=${brand}\\b[^.]{0,40}?\\s(?:is|are)\\s)`, "i") : null;
  const parts = again ? plain.split(again) : [plain], told = parts.filter((p) => /\bindicated\b/i.test(p)), tried = (told.length ? told : parts).map(one);
  return tried.find(whole) ?? tried.find(Boolean) ?? null;
}
function one(text: string): string | null {
  const said = (text.match(/\bindicated\b\s*:?\s*(.+)/i)?.[1] ?? text).split(/\s*Limitations? of Use/i)[0];
  const END = /\.\s(?=[A-Z•(]|\d\.\d|$)|\s\d\.\d\s(?=[A-Z])/, stop = (s: string) => s.split(END)[0];
  const tidy = (s: string) => s.replace(/\s\d\.\d\s*$/, "").replace(/^[\s:.,;•\])]+|[\s:.,;•\[(]+$/g, "").replace(/[,;]?\s(?:and|or)$/i, "").trim();
  const [intro, ...rest] = said.split(/\s*•\s*/), items: string[] = [];
  if (!END.test(`${intro} `)) for (const x of rest) { const t = tidy(stop(x)); if (t) items.push(t); if (x.slice(stop(x).length).replace(/^[.\s]+/, "")) break; }
  const lower = (s: string) => (/^[A-Z][a-z]+ [A-Z]/.test(s) ? s : s.replace(/^[A-Z](?=[a-z]{2})/, (c) => c.toLowerCase()));
  const open = (s: string) => s.replace(/^(?:for the following(?: indications?| conditions?)?|in|as follows|for)\s*:?$/i, "").replace(/^(?:for|as follows|for the following(?: indications?| conditions?)?)\s*:\s*/i, "").replace(/^for (the )?/i, "").replace(/\b(of|for|in|with|to|who|that)\s*:\s*(.*)$/i, (_, a, b) => `${a} ${lower(b)}`);
  const lead = open(tidy(items.length ? intro : stop(said))), list = items.map((x, i) => (i || lead ? lower(x) : x));
  const joined = list.length === 2 && !list.some((x) => /,| and /.test(x)) ? list.join(" and ") : list.reduce((a, x) => (a ? `${a}${JOINS.test(a) ? " " : "; "}${x}` : x), "");
  const out = open([lead, joined].filter(Boolean).join(JOINS.test(lead) && !/following$/i.test(lead) ? " " : ": ")).replace(/^[\s,;:]+/, "");
  return out.length < 4 ? null : out[0].toUpperCase() + out.slice(1);
}
