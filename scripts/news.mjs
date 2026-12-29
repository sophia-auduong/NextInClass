// Weekly news scan. Lists what may need a look; never changes the site's data.
// "node scripts/news.mjs" covers the time since the last scan (at least 8 days); --days=30 looks further back.
import { mkdir, readFile, writeFile } from "node:fs/promises";
const root = new URL("../", import.meta.url), j = async (p) => JSON.parse(await readFile(new URL(p, root), "utf8"));
const [{ companies }, gen, drugs, rows] = await Promise.all([j("data/companies.json"), j("data/generated/companies.json"), j("data/drugs.json"), j("data/rows.json")]);
const DAY = 864e5, mark = new URL("backups/news-last.txt", root), asked = +(process.argv.find((a) => a.startsWith("--days="))?.slice(7) ?? 0);
const last = Date.parse(await readFile(mark, "utf8").catch(() => "")) || 0, days = asked || Math.min(60, Math.max(8, Math.ceil((Date.now() - last) / DAY) + 1)), since = new Date(Date.now() - (last || asked ? days : 8) * DAY).toLocaleDateString("en-CA");
const get = async (u) => { for (let i = 0; ; i++) try { const r = await fetch(u, { signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; } catch (e) { if (i > 1) throw e; await new Promise((s) => setTimeout(s, 1500 * (i + 1))); } };
const out = [], failed = [], section = (t, l) => { out.push(`\n${t} (${l.length})`, ...(l.length ? l.map((x) => `- ${x}`) : ["- None"])); };

// What the site says today, so a headline can be compared with it.
const known = new Map(), put = (n, s) => { if (n?.length > 4) known.set(n.toLowerCase(), s); };
for (const [c, v] of Object.entries(gen.companies)) { for (const p of v.pipeline) put(p.name, `${p.name}, ${c}: ${p.approved ? "on the market" : `phase ${p.phase}`}`); for (const p of v.products) { put(p.name, `${p.name}, ${c}: on the market`); put(p.generic?.split("-")[0], `${p.name}, ${c}: on the market`); } }
for (const d of drugs) { const s = Object.entries(rows).filter(([k]) => k.startsWith(`${d.id}:`)).map(([k, r]) => `${k.split(":")[1]} ${r.status}`).join(", "); for (const n of [d.brand, d.generic]) if (n) put(n, `${d.brand ?? d.generic}, ${d.company}: ${s} (full profile)${known.has(n.toLowerCase()) ? `; also ${known.get(n.toLowerCase()).split(": ")[1]} for other uses` : ""}`); }
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), firm = companies.map((c) => [c.name, [...c.name.split("/"), ...c.aka.split("|")].filter(Boolean).map((n) => n.length < 4 ? new RegExp(`\\b${esc(n.toUpperCase())}\\b`) : new RegExp(`\\b${esc(n)}\\b`, "i"))]);
const about = (t) => ({ who: firm.filter(([, l]) => l.some((r) => r.test(t))).map(([n]) => n), what: [...known].filter(([n]) => new RegExp(`\\b${esc(n)}\\b`, "i").test(t)).map(([, s]) => s) });

// 1. Headlines from open news feeds. Fierce Pharma's own news feed blocks scripts, so the weekly task searches it instead.
const text = (x, k) => (x.match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`))?.[1] ?? "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;|&apos;/g, "’").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim(), news = [];
for (const [name, url] of [["BioPharma Dive", "https://www.biopharmadive.com/feeds/news/"], ["FDA", "https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/press-releases/rss.xml"]]) try {
  const items = (await (await get(url)).text()).match(/<item>[\s\S]*?<\/item>/g) ?? [], dates = items.map((x) => Date.parse(text(x, "pubDate"))).filter(Boolean);
  if (!items.length) throw new Error("no headlines came back");
  if (Math.min(...dates) > Date.parse(since)) out.push(`Note: ${name}'s feed only goes back to ${new Date(Math.min(...dates)).toLocaleDateString("en-CA")}, so search it for earlier days.`);
  for (const x of items) { const when = Date.parse(text(x, "pubDate")), t = text(x, "title"), a = about(`${t} ${text(x, "description")}`); if (when >= Date.parse(since) && (a.who.length || a.what.length)) news.push(`${new Date(when).toLocaleDateString("en-CA")} | ${t} | ${name} | ${text(x, "link")}${a.who.length ? ` | Companies: ${a.who.join(", ")}` : ""}${a.what.length ? ` | Site says: ${a.what.join("; ")}` : ""}`); }
} catch (e) { failed.push(`${name}: ${e.message}`); }
section("Headlines about your companies", news);

// 2. ClinicalTrials.gov: phase 2 and 3 trials stopped early, and new phase 3 trials.
const CT = async (c, q) => { const p = new URLSearchParams({ "filter.advanced": `(${c.trials.map((t) => `AREA[LeadSponsorName]"${t}"`).join(" OR ")}) AND ${q}`, fields: "NCTId,BriefTitle,OverallStatus,WhyStopped,LastUpdatePostDate,StudyFirstPostDate,InterventionName,Phase", pageSize: "100" }); return (await (await get(`https://clinicaltrials.gov/api/v2/studies?${p}`)).json()).studies.map((s) => { const p = s.protocolSection, st = p.statusModule; return { c: c.name, id: p.identificationModule.nctId, title: p.identificationModule.briefTitle, why: st.whyStopped, status: st.overallStatus.toLowerCase(), at: st.lastUpdatePostDateStruct?.date, first: st.studyFirstPostDateStruct?.date, on: (p.armsInterventionsModule?.interventions ?? []).map((i) => i.name).filter((n) => !/placebo/i.test(n)).slice(0, 3).join(", ") }; }); };
const stopped = [], fresh = [], queue = [...companies], phase = "(AREA[Phase]PHASE2 OR AREA[Phase]PHASE3)";
await Promise.all(Array.from({ length: 4 }, async () => { for (let c; (c = queue.shift()); ) try {
  stopped.push(...await CT(c, `AREA[LastUpdatePostDate]RANGE[${since},MAX] AND ${phase} AND (AREA[OverallStatus]TERMINATED OR AREA[OverallStatus]WITHDRAWN OR AREA[OverallStatus]SUSPENDED)`));
  fresh.push(...await CT(c, `AREA[StudyFirstPostDate]RANGE[${since},MAX] AND AREA[Phase]PHASE3`));
} catch (e) { failed.push(`ClinicalTrials.gov for ${c.name}: ${e.message}`); } }));
const line = (x, d, extra = "") => `${d} | ${x.c} | ${x.on || "drug not named"} | ${x.title} | ${extra}https://clinicaltrials.gov/study/${x.id}`, order = (l) => l.sort((a, b) => a.c.localeCompare(b.c));
section("Phase 2 and 3 trials listed as stopped (record updated in this period, so some stopped earlier)", order(stopped).map((x) => line(x, x.at, `${x.status}: ${x.why ?? "no reason given"} | `)));
section("New phase 3 trials", order(fresh).map((x) => line(x, x.first)));

if (!asked && !failed.length) { await mkdir(new URL("backups/", root), { recursive: true }); await writeFile(mark, new Date().toISOString()); }
console.log(`NEWS SCAN since ${since}. Nothing on the site was changed.\n${out.join("\n")}${failed.length ? `\n\nCOULD NOT READ (${failed.length})\n- ${failed.join("\n- ")}` : ""}`);
process.exit(failed.length ? 1 : 0);
