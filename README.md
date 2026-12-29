# Next in Class

Live at https://next-in-class.vercel.app. A static Next.js site; it makes no server or AI calls.

- `npm run dev`: run locally at http://localhost:3000
- `npm run refresh`: pull current trials, FDA labels, NIH disease descriptions and each company’s products and pipeline into `data/generated/`
- `npm run check`: confirm every row is valid and each label figure still matches the FDA label text
- `npm run build`: write the site to `out/`

## How it’s laid out
Company snapshot (`/company/abbvie/`; all of them at `/companies/`), then therapy area (`/company/abbvie/immunology/`), then drug. Reviewed drugs open `/drug/…`; the rest open the live lookup at `/explore/`.

## Data
- `data/drugs.json`: the drug list (mechanism, pathway, indications), set by hand
- `data/rows.json`: one row per drug per indication, set by hand; label figures carry the exact label text in `quote`
- `data/revenue.json`: each drug's yearly sales and its company's total, in millions, set by hand from annual results
- `data/companies.json`: the companies covered, who runs their trials, and hand-made fixes to drug names and therapy areas
- `data/scope.json`: what each area includes and leaves out, shown on its page
- `data/signoff.json`: set an area to `true` once its drug list is signed off, which removes the Draft note
- `data/generated/`: written by `npm run refresh`; don't edit

To add a disease area, add rows to the data files, its label pattern in `scripts/check.mjs`, its search term in `scripts/refresh.mjs`, and an entry in `IND` and `AREAS` in `lib/data.ts`.

## Reviewing the written parts
- Company pages open with a "Portfolio story" (top sellers, patent cliff, new drugs) and "What's new" (past 12 months). Both are built from the data files, so they update with `npm run refresh`. `data/new.json` adds three things by hand: what each newly approved drug treats, in a few words from its FDA label; new or wider uses of older drugs, each with a quote from the label; and the date each trial result came out. The refresh finds labels whose approved uses changed, but not what changed, so compare the label with its older version on DailyMed. List rewording and removals under `skip` with a reason. The phrases stay in local preview until `reviewed` has a date; until then a published page names the therapy area instead. `npm run check` lists new approvals and changed labels that still need a phrase.

`data/summaries.json` (market summaries) and `data/readouts.json` (what each pipeline result means) and `data/diseases.json` (disease facts) show only in local preview until reviewed. To publish them, replace `"reviewed": null` with a date such as `"2027-01-05"`: once per area in the summaries file, once at the top of the other two.

## Cystic fibrosis and opening lines

- Vertex's five cystic fibrosis drugs have full profiles. Results are average lung-function gains (`"kind": "points"` in `data/rows.json`), not shares of people. `"tie": true` marks a trial built to show "no worse".
- `data/watch.json` lists other companies' cystic fibrosis drugs, picked by hand. `npm run refresh` updates their trial dates.
- `data/made.json` holds what each drug does and is made of. The site shows only what it does; composition is kept but not displayed. Approved December 27, 2026. An optional `type` replaces the drug type in the sentence, as with Vertex's combination pills.
- `data/apart.json` holds the "Differentiator" for the 39 fully profiled drugs: one line, how it works, and "Considerations", each with the label or paper words behind it. `npm run check` confirms the label words are still there. Reviewed December 26, 2026.
- `lib/ridge.ts` holds the mountain shapes. `components/Hills.tsx` draws them on the front page. After changing the shapes, run `npm run ridge` to redraw `app/ridge.svg`, the faint copy in the top bar and footer.
- `scripts/made.mjs` reads drug type and composition for all other company drugs from the National Cancer Institute's free dictionary. Targets come from ChEMBL.
- `node scripts/refresh.mjs --only=trikafta,kalydeco` updates just those drugs.
- `app/how-to-use/page.tsx` explains the search, the labels and the sources. It is linked from the front page and the footer. Change it when a label or a type of source changes.
- `data/people.json` holds US patient numbers and trends for diseases without their own page, under every name people search. Hidden on the published site until `reviewed` has a date. `scripts/check-people.mjs` tests it.
- `data/deals.json` holds each company's key acquisitions: up to five deals that brought in a drug the company still lists. Drug names, links and trial stages are looked up from the company's own list. Hidden on the published site until `reviewed` has a date; a deal with `"draft": true` stays hidden until that mark is removed. `scripts/check-deals.mjs` tests it.
- `data/also.json` links everyday disease names ("eczema") and short forms ("RA") to the wording FDA labels use, so both find the same drugs. `scripts/check-also.mjs` tests it. Names such as "Crohn's" are matched however the apostrophe is typed (`NAMED` in `lib/live.ts`).
- `lib/wording.ts` shortens a label's approved use for the "Approved for" row. `scripts/uses.mjs` stores that wording for drugs the FDA's label search can't find by name (vaccines, cell therapies, Ozempic and others), and `scripts/check-uses.mjs` tests both.
- `data/targets.json` explains each target and pathway in one or two sentences, with a source and quote. A new target in `data/drugs.json` needs an entry, or `scripts/check-targets.mjs` fails. Hidden on the published site until `reviewed` has a date.
- `makers` and `biosimilars` in `data/companies.json` correct labels that name a repackager, and mistakes on the FDA's biosimilar page.
- `scripts/biosimilars.mjs` reads the FDA's biosimilar list into `data/generated/biosimilars.json` (part of `npm run refresh`). It stops if the FDA page changes shape. That list alone decides what counts as a biosimilar. `components/Copies.tsx` shows the section, only on brands that have one.
- Each section starts with a soft green line above its header (`.fold` and `.starts` in `app/globals.css`). The section icons were removed December 27, 2026, at the user's request.
- `lib/generic.ts` decides the generic name shown beside a brand (no FDA suffix, no salt); `components/Name.tsx` shows it. `generics` in `data/companies.json` fills in labels that leave it out.
- `cber` in `data/companies.json` holds approval dates for cell therapies, gene therapies and vaccines, which the FDA drug approvals file leaves out. Add new ones by hand from the FDA's yearly lists.
- `scripts/names.mjs` lists every drug name the site knows, for the search box suggestions. It loads only once someone uses the box.
- Drug search pages show as soon as the FDA and ClinicalTrials.gov answer. ChEMBL (drug type and target) can take 20 seconds, so it fills in afterward; the FDA's drug class stands in until then.
- `scripts/rivals.mjs` builds the competitor lists for every other marketed brand from FDA labels. `scripts/match.mjs` holds the disease and target wording it looks for; `scripts/check-rivals.mjs` tests it against well-known markets.
- `scripts/dose.mjs` reads how often each drug is given. Unclear labels are left blank on purpose; dosing already checked in `data/rows.json` always wins.
- `components/Lanes.tsx` draws the columns of tap-to-open cards, and `components/Board.tsx` adds the “Group competitors by” switch.
- Colors: each stage has a soft fill with dark text (green, lavender, peach, pale blue) and a stronger `mark` color for dots and thin edges; drug types have pale tags, and red is only for boxed warnings. Every value comes from color-palette.md and sits at the top of `app/globals.css`; tags are in `components/Tags.tsx`.
- `scripts/type.mjs` works out each competitor’s drug type; types already checked in `data/drugs.json` always win, and unknown ones say so.
- US first: `us` and `usChange` in `data/revenue.json` drive every sales figure. Worldwide numbers are kept for checking and only show, labeled, when a company gives no US split.
- `npm run weekly` refreshes a copy, checks it, then swaps the new data in and lists what changed. If anything fails, the site stays as it was. The last four versions are kept in `backups/`.
- `data/about.json` holds each company's one-liner, always in the same form: country, focused on x, y and z, then "Known for" a landmark drug if there is one. `known` holds why that drug mattered, with its own source. `calls` holds what the company calls itself, in the exact words of its latest document we could read: the line says "biotech" only if the company does, and "drugmaker" otherwise (J&J is a "company", as it also makes medical devices). When a company lists more than three areas, the line uses the ones that fit its biggest US sellers. It stays off the published site until `reviewed` has a date.
- `components/Stack.tsx`: on drug pages, competitor cards can be dragged (or added with +) under "This drug" to line up their facts.
- Wording: say “competitor” in anything readers see, never “rival”.
- Source links are hidden until someone taps "Show sources". It is one switch for the whole site (`Cited` and `Src` in `components/App.tsx`), so wrap any new source link in `Cited`. Results that come only from a company release say so even when sources are hidden.
- Wikipedia is never a source. `scripts/check-about.mjs` fails if it appears anywhere in `data/`. Company one-liners cite the company's own reports, with the exact words in `quote`.
- `npm run news` lists the past week’s headlines (BioPharma Dive, FDA), stopped phase 2 and 3 trials and new phase 3 trials for the tracked companies. It never changes data. `--days=30` looks further back. The Monday task runs it and also searches Fierce Pharma, whose own feed blocks scripts.
- `data/patents.json` holds when each brand’s main US patent or FDA exclusivity ends, with the source line it came from. Later settlements override annual reports (Rinvoq, Vyndamax). `"pending": true` shows a linked "(in progress)" beside a year that an undecided extension, lawsuit or FDA decision could still move; the note says which. It is updated by hand, like sales: recheck when annual reports come out each February.
