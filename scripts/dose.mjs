// How often a drug is given, once treatment is under way, read from the dosing section of its FDA label.
// Returns null when the label isn't clear, so the site can say so instead of guessing.
import { DISEASES, plain } from "./match.mjs";
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10, twelve: 12, once: 1, twice: 2 }, num = (s) => NUM[s.toLowerCase()] ?? +s;
const N = "(\\d+|one|two|three|four|five|six|eight|ten|twelve)";
const many = (n, unit) => n === 1 ? `Once a ${unit}` : n === 2 ? `Twice a ${unit}` : `${n} times a ${unit}`;
/** Each pattern gives one plain phrase, so "Q2W", "every other week" and "every 2 weeks" read the same. */
const SAID = [
  [new RegExp(`every ${N}(?: weeks?| months?)?(?: (?:to|or) |-)(?:every )?${N} (hour|day|week|month)s?`, "gi"), (m) => `Every ${num(m[1])} ${/ or /i.test(m[0]) ? "or" : "to"} ${num(m[2])} ${m[3].toLowerCase()}s`],
  [new RegExp(`(?:once )?every[ -]${N}[ -](hour|day|week|month|year)s?`, "gi"), (m) => { const n = num(m[1]), u = m[2].toLowerCase(); return n === 1 ? many(1, u) : n === 12 && u === "hour" ? "Twice a day" : n === 24 && u === "hour" ? "Once a day" : n === 8 && u === "hour" ? "3 times a day" : n === 6 && u === "hour" ? "4 times a day" : n === 7 && u === "day" ? "Once a week" : n === 48 && u === "hour" ? "Every 2 days" : u === "day" && n % 7 === 0 ? `Every ${n / 7} weeks` : n === 12 && u === "month" ? "Once a year" : `Every ${n} ${u}s`; }],
  [/(?<=mg[^.;]{0,70})every other (day|week|month)|every other (week|month)/gi, (m) => `Every 2 ${(m[1] ?? m[2]).toLowerCase()}s`],
  [/\bQ(\d+)W\b/g, (m) => +m[1] === 1 ? "Once a week" : `Every ${m[1]} weeks`],
  [/\b(?:two|2) (?:or|to) (?:three|3) times (?:a |per )?(?:day|daily)/gi, () => "2 or 3 times a day"],
  [/\b(once|twice|two times|three times|four times|3 times|4 times)[ -](?:a |per |each |every )?(day|daily|week|weekly|month|monthly|year|yearly)\b/gi, (m) => many(m[1].toLowerCase() === "once" ? 1 : /^(twice|two)/i.test(m[1]) ? 2 : /^(three|3)/i.test(m[1]) ? 3 : 4, m[2].toLowerCase().replace("daily", "day").replace(/ly$/, ""))],
  [/\b(?:every|each) (day|week|month|morning|evening|night)\b|\b(?:every|each) (day|week|month) /gi, (m) => many(1, { morning: "day", evening: "day", night: "day" }[(m[1] ?? m[2]).toLowerCase()] ?? (m[1] ?? m[2]).toLowerCase())],
  [/(?<!once |twice |times |total |maximum |recommended |usual |starting |initial |max )\b(daily|weekly|monthly)\b(?! (?:dos|max|total|insulin|basal))/gi, (m) => many(1, m[1].toLowerCase().replace("daily", "day").replace(/ly$/, ""))],
  [/\b(?:of|in|for) (?:a|an|each|the|every)? ?(\d+)[ -]day (?:treatment )?cycles?/gi, (m) => `In ${m[1]}-day cycles`],
  [/once per chemotherapy cycle/gi, () => "Once per chemo cycle"],
  [/\bas needed\b/gi, () => "As needed"],
  [/\b(?:one-time|single)[ -](?:dose )?(?:intravenous|subcutaneous|intrathecal|subretinal|infusion|injection)\b(?! (?:vial|pen|bag|site))/gi, () => "Single dose"],
];
function said(s) {
  const hit = []; let rest = s.replace(/(?:doubl|increas|adjust|titrat|escalat|increment|interval|evaluat|assess)[^.;]{0,110}?every (?:\d+|one|two|three|four)(?: (?:to|or) (?:\d+|two|three|four))? (?:day|week|month)s?/gi, (x) => " ".repeat(x.length)).replace(/(?:once[ -])?weekly (?:oral )?methotrexate|methotrexate[^.;]{0,30}weekly|prednis\w+[^.;]{0,50}(?:once|twice)[ -]daily/gi, (x) => " ".repeat(x.length)); // how fast to raise a dose isn't how often to take it
  for (const [re, fn] of SAID) rest = rest.replace(re, (...a) => { const m = a.slice(0, a.findIndex((x) => typeof x === "number")), i = a.find((x) => typeof x === "number"); hit.push([i, fn(m)]); return " ".repeat(m[0].length); });
  return hit.sort((a, b) => a[0] - b[0]);
}
const SKIP = /miss(ed|es)|forgot|pediatric(?! patients (?:aged )?\d+ years (?:of age )?and older)|children|neonat|infants?\b|years to less|less than \d+ (?:kg|years)|\d+ to (?:less than )?\d+ (?:kg|years)|impairment|inhibitor(?:s)?[^.]{0,40}(?:reduce|avoid|decrease)|CYP|monitor|obtain|laborator|premedicat|pre-medicat|prior to (?:each|initiat|start)|before (?:each|initiat|start)|vaccin|do not exceed|not (?:recommended|exceed|been studied)|maximum|reduce|reduction|interrupt|discontinu|adverse|toxicit(?!y,? or|y\.)|switching|transition|converting|hemodialysis|dialysis|poor metaboliz|elderly|geriatric|storage|refrigerat|delay|preservative-free|lubricant|mouthwash|vasoconstrict|no more (?:than|often)|not more (?:than|often)|infusion set|cannula|calcium (?:and|1|supplement)|vitamin D|folic acid|blood (?:glucose|pressure) (?:test|check)/i;
const START = /\b(doubl\w*|increas\w*|adjust\w*|escalat\w*|uptitrat\w*|intervals? of|if (?:needed|additional)|may (?:be )?(?:need|benefit|consider)\w*|consider|some patients|start(?:ing)?|initial(?:ly)?|initiat\w*|induction|loading|titrat\w*|day 1\b)/i;
const LATER = /(?:followed by|and then|, then|then|thereafter|maintenance|subsequent(?:ly)?|starting (?:at|on) (?:week|day)|beginning)/i;
/** The dose people stay on: what comes after "then" or "followed by", or right before "thereafter". */
function steady(s) {
  const h = said(s); if (h.length < 2) return h.map((x) => x[1]);
  const m = s.match(LATER); if (!m) return h.map((x) => x[1]);
  if (/thereafter/i.test(m[0])) { const before = h.filter(([i]) => i < m.index); if (before.length) return [before.at(-1)[1]]; }
  const after = h.filter(([i]) => i > m.index); return (after.length ? after : h).map((x) => x[1]);
}
const SHORT = { "nasal-polyps": /CRSwNP/, "eoe": /\bEoE\b/, "prurigo": /\bPN\b/, "hives": /\bCSU\b/, "ad": /\bAD\b/, "hes": /\bHES\b/, "egpa": /\bEGPA\b/, "wet-amd": /nAMD|\bAMD\b/, "dme": /\bDME\b/, "mg": /\bgMG\b/, "nmosd": /NMOSD/, "hs": /\bHS\b/, "ra": /\bRA\b/, "psa": /\bPsA\b/, "as": /\bAS\b|axSpA/, "rcc": /\bRCC\b/, "hcc": /\bHCC\b/, "bladder": /\bUC\b/, "hnscc": /HNSCC/, "hodgkin": /\bcHL\b/, "biliary": /\bBTC\b/, "colorectal": /\bCRC\b/, "sclc": /(?<!N)\bSCLC\b/, "asthma": /asthma/i, "severe-asthma": /asthma/i };
export function dosing(text, ids, kind = "") {
  const t = plain(text).replace(/^2 DOSAGE (?:AND|&) ADMINISTRATION\s*/i, ""), cut = t.search(/\s2\.1\s+[A-Z][a-z]/), top = cut > 90 ? t.slice(0, cut) : t.slice(0, 3000);
  const read = (body) => {
    const parts = body.split(/\s*[([]\s*(?:see [^)\]]*|\d+(?:\.\d+)?(?:\s*,\s*\d+(?:\.\d+)?)*)\s*[)\]]\s*\.?|\s•\s|(?<=[a-z)]\.)\s+(?=[A-Z])|;\s/).map((s) => s?.trim()).filter(Boolean), RE = Object.fromEntries(DISEASES.map(([id, , re]) => [id, re]));
    const got = Object.fromEntries(ids.map((d) => [d, []])), any = []; let now = [];
    for (const s of parts) {
      const here = ids.filter((d) => RE[d].test(s) || SHORT[d]?.test(s)); if (here.length) now = here;
      // A heading for some other disease ends the part that applies to the last one.
      else { const h = s.match(/^([A-Za-z][^.:;]{1,70}):\s/)?.[1]; if (h && ids.length && !/dos(e|age|ing)|adult|patient|weigh|pediatric|week|day|initial|mainten|load|admin|start|test|recommend|route|oral|inject|infus|tablet|capsule|inhal|subcut|intraven|mg|kg|years|regimen|combination|monotherapy|agent|treatment|induction|subsequent|instruction|schedule|swallow|take|option|dilut|premed|phase|cycle|hour|night|morning|bedtime|naive|naïve|experienced|line|step|usual|general|use/i.test(h)) now = ["other"]; }
      if (!/eye/i.test(kind) && /ophthalmic|eye drops/i.test(s)) continue;
      if (SKIP.test(s) && !/\badults?\b/i.test(s)) continue;
      const f = [...new Set(steady(s))]; if (!f.length) continue;
      const e = { f, adult: /\badults?\b/i.test(s) && !/pediatric|adolesc/i.test(s), start: START.test(s) && !(LATER.test(s) && !/doubl|increas|escalat|titrat/i.test(s)) }; any.push(e); for (const d of now.length ? now : ids) got[d]?.push(e);
    }
    return { got, any };
  };
  const settle = (l) => {
    if (!l.length) return null;
    const main = l.some((e) => !e.start) ? l.filter((e) => !e.start) : l, keep = main.some((e) => e.adult) ? main.filter((e) => e.adult) : main;
    let f = [...new Set(keep.flatMap((e) => e.f))];
    if (f.length > 1) f = f.filter((x) => x !== "Single dose" && x !== "As needed");
    const two = f.filter((x) => /cycles/.test(x)); if (two.length === 2 && f.length === 2) return `In ${two.map((x) => +x.match(/\d+/)[0]).sort((a, b) => a - b).join("- or ")}-day cycles`;
    const cyc = f.find((x) => /cycles/.test(x)); if (cyc && f.length <= 3 && f.filter((x) => /cycles/.test(x)).length === 1) return cyc;
    if (f.includes("Every 4 weeks")) f = f.filter((x) => x !== "Once a month");
    if (!f.length) return null;
    if (f.length === 1) return f[0];
    const wk = f.map((x) => x === "Once a week" ? [1, 1, "weeks"] : (x.match(/^Every (\d+)(?: (?:or|to) (\d+))? (weeks|months)$/) ?? []).slice(1).map((v, k) => k < 2 ? +(v ?? 0) : v)).map(([x, y, u]) => [x, y || x, u]);
    if (wk.every(([x, , u]) => x && u === wk[0][2])) { const all = [...new Set(wk.flatMap(([x, y]) => [x, y]))].sort((x, y) => x - y); if (all.at(-1) / all[0] > 4) return null; return `Every ${all[0]} ${all.length > 2 ? "to" : "or"} ${all.at(-1)} ${wk[0][2]}`; }
    if (f.length === 2) return f.every((x) => /a day$/.test(x)) ? f.includes("Once a day") && f.includes("Twice a day") ? "Once or twice a day" : "Daily, varies by dose" : f.some((x) => /hours|a day|days|needed|dose/.test(x)) ? null : `${f[0]} or ${f[1][0].toLowerCase()}${f[1].slice(1)}`;
    return f.every((x) => /times a day|Twice a day|Once a day/.test(x)) ? "Daily, varies by dose" : null;
  };
  const a = read(top), b = cut > 90 ? read(t.slice(cut, cut + 6000)) : null, all = settle(a.any) ?? (b && settle(b.any)), out = {};
  const off = /21 (?:consecutive )?days[^.;]{0,60}7 days off/i.test(top) ? ", 3 weeks on, 1 week off" : "";
  for (const d of ids) out[d] = settle(a.got[d]) ?? (a.any.length ? null : b && settle(b.got[d])) ?? all;
  // One-time treatments, unless the label goes on to a repeating dose.
  const once = ids.some((d) => out[d] === "Single dose"), again = said(t.slice(0, 6000)).some(([, x]) => /^Every \d+ (weeks|months)|^Once a (week|month)/.test(x));
  if (once) for (const d of ids) if (again) { if (out[d] === "Single dose") out[d] = null; } else if (/one-time|single[- ]dose intravenous/i.test(t)) out[d] = "Single dose";
  if (/daily|per day/i.test(top)) for (const d of ids) if (out[d] === "Every 2 days") out[d] = null;
  // Eye injections start monthly and are then spaced out to suit the patient.
  if (/intravitreal/i.test(top) && /monthly|every 4 weeks/i.test(top) && /every (?:8|12|16) weeks|weeks? (?:20|24|28)\b|less frequent|every 3 months/i.test(top)) for (const d of ids) if (!out[d] || /month|4 weeks/.test(out[d])) out[d] = "Monthly at first, then less often";
  if (off) for (const d of ids) if (out[d] === "Once a day") out[d] += off;
  // Mealtime insulins have no set interval of their own.
  if (/insulin/i.test(kind) && !/once[ -]weekly/i.test(top)) for (const d of ids) if (!/^(Once|Once or twice|Twice) a day/.test(out[d] ?? "")) out[d] = /meal/i.test(top) ? "With meals" : null;
  for (const d of ids) if (d === "migraine" && (!out[d] || /dose|day/.test(out[d]))) out[d] = "As needed";
  return out;
}
