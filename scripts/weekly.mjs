// Weekly update: refresh a copy, check the copy, and only then swap the new data in. Never publishes anything.
// "node scripts/weekly.mjs" does it all; add --dry to see what would change without touching the site.
import { cp, mkdir, mkdtemp, readFile, readdir, rm, symlink } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url)), dry = process.argv.includes("--dry"), tmp = await mkdtemp(join(tmpdir(), "next-in-class-"));
const stop = async (why) => { await rm(tmp, { recursive: true, force: true }); console.log(`STOPPED. The site was not changed.\n${why}`); process.exit(1); };
for (const f of await readdir(root)) if (!["node_modules", ".next", "out", "backups"].includes(f)) await cp(join(root, f), join(tmp, f), { recursive: true });
await symlink(join(root, "node_modules"), join(tmp, "node_modules"));
const run = (...a) => { const r = spawnSync("npm", ["run", ...a], { cwd: tmp, encoding: "utf8", maxBuffer: 1 << 26 }); return { ok: r.status === 0, text: `${r.stdout}${r.stderr}`.trim().split("\n").slice(-25).join("\n") }; };
const pull = run("refresh"); if (!pull.ok) await stop(`The refresh failed:\n${pull.text}`);
const test = run("check"); if (!test.ok) await stop(`The new data failed the check:\n${test.text}`);
const j = async (dir, f) => JSON.parse(await readFile(join(dir, "data/generated", f), "utf8")), both = async (f) => [await j(root, f), await j(tmp, f)];
const [[co, cn], [ro, rn], [lo, ln]] = await Promise.all(["companies.json", "rivals.json", "labels.json"].map(both)), out = [];
// A big drop usually means a public site answered with only part of its data.
const count = (c, k) => Object.values(c.companies).reduce((n, v) => n + v[k].length, 0);
for (const [what, a, b] of [["products", count(co, "products"), count(cn, "products")], ["pipeline drugs", count(co, "pipeline"), count(cn, "pipeline")], ["competitor brands", ro.brands.length, rn.brands.length]]) if (b < a * 0.9) await stop(`Only ${b} ${what} came back, down from ${a}. A public source may be having trouble; try again later.`);
const by = (l) => new Map(l.map((x) => [x.name, x])), section = (t, l) => { if (l.length) out.push(`\n${t} (${l.length})`, ...l.map((x) => `- ${x}`)); };
const add = [], gone = [], fresh = [], left = [], moved = [], dates = [];
for (const [c, v] of Object.entries(cn.companies)) {
  const was = co.companies[c] ?? { products: [], pipeline: [] }, [po, pn, oo, on] = [was.products, v.products, was.pipeline, v.pipeline].map(by);
  for (const n of pn.keys()) if (!po.has(n)) add.push(`${n}, ${c}`);
  for (const n of po.keys()) if (!pn.has(n)) gone.push(`${n}, ${c}`);
  for (const [n, x] of on) { const o = oo.get(n); if (!o) fresh.push(`${n}, ${c}, phase ${x.phase}`); else { if (o.phase !== x.phase) moved.push(`${n}, ${c}: phase ${o.phase} to ${x.phase}`); if (!x.approved && x.phase === 3 && o.next !== x.next) dates.push(`${n}, ${c}: ${o.next ?? "no date"} to ${x.next ?? "no date"}`); } }
  for (const n of oo.keys()) if (!on.has(n)) left.push(`${n}, ${c}`);
}
section("New products on the market", add); section("Products no longer listed", gone); section("New in the pipeline", fresh); section("Left the pipeline list", left); section("Changed phase", moved); section("Phase 3 dates that moved", dates);
const boxed = (l) => (l?.boxedWarningText ? "has a boxed warning" : "has no boxed warning");
section("FDA labels updated on reviewed drugs", Object.keys(ln).filter((k) => ln[k] && lo[k]?.effective !== ln[k].effective).map((k) => `${k}${boxed(lo[k]) !== boxed(ln[k]) ? `: BOXED WARNING CHANGED, now ${boxed(ln[k])}` : lo[k]?.boxedWarningText !== ln[k].boxedWarningText ? ": boxed warning wording changed" : ""}`));
if (!dry) {
  const keep = join(root, "backups"), day = new Date().toLocaleDateString("en-CA"); await mkdir(keep, { recursive: true });
  await cp(join(root, "data/generated"), join(keep, `generated-${day}-${Date.now()}`), { recursive: true });
  await cp(join(tmp, "data/generated"), join(root, "data/generated"), { recursive: true });
  for (const f of (await readdir(keep)).filter((x) => /^generated-\d{4}-\d\d-\d\d-\d+$/.test(x)).sort().slice(0, -4)) await rm(join(keep, f), { recursive: true });
}
await rm(tmp, { recursive: true, force: true });
console.log(`${dry ? "DRY RUN, nothing changed." : "DONE. New data is in place and the check passed."}\n${test.text.split("\n").filter((x) => /problems/.test(x)).join("\n")}\n${out.length ? out.join("\n") : "\nNothing changed since the last refresh."}`);
