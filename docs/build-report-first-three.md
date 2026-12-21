# Build report: the first three (F1, F2, F3, U1)

Written 2026-12-21 by Opus Claude. Branch `feat/f1-f2-f3-u1`, committed locally. **Not pushed, no PR, nothing deployed.** Ahmed reviews first and decides about push and preview.

Specs: [improvement-proposals.md](improvement-proposals.md). The plan for what comes next: [build-plan-after-first-three.md](build-plan-after-first-three.md).

## Summary

| Item | What a visitor sees now | Main files |
|---|---|---|
| F1 Honest AI status | The counter says how each request was grouped ("Matched a word heard before", "Matched by close spelling", "Grouped by AI", or "New item. AI grouping is off right now, so the owner can merge it into another item later"). The sample café's owner page shows "AI grouping: on / off". Landing, FAQ, How it works, README and the Agent Toolkit proof are true whether Bedrock answers or not | `lib/server/ai.ts`, `api/asks/route.ts`, `api/status/route.ts`, `lib/grouping-note.ts`, `owner/AiStatus.tsx`, `landing/*` |
| F2 Starter dictionary | A new café, pharmacy, grocery or bakery can start with about 25 common requests, each with words in English, Arabic, Franco-Arabic, French and Spanish. "كرواسون لوز", "krwason loz" and "croissant aux amandes" land on one item with no AI. The sample café knows more words too | `lib/starter-items.ts`, `auth/ShopFields.tsx`, new migration |
| F3 Merge items | "Merge…" on every stock line opens a picker; the merge moves the requests, joins the words, keeps the right price and the earlier stocked date, and offers Undo for 10 seconds. The sample café merges in memory, per visitor | `lib/merge.ts`, `report/MergeDialog.tsx`, `report/MergeToast.tsx`, `report/WeekReport.tsx`, new migration |
| U1 Landing hero | The first HTML holds the sample café's real week: "Turned away 67 requests this week, EGP 7,430" on a receipt card, three ways of asking ("oat latte", "حليب شوفان", "halib shofan") settling onto the one item, the next three items, and a field that opens the counter with the visitor's words filled in. No torn edge on phones | `app/page.tsx`, `lib/server/demo-week.ts`, `lib/hero-week.ts`, `landing/HeroReceipt.tsx`, `landing/receipt.css` |

The figures in the screenshots come from a local copy of the seed plus the test requests recorded while taking them. The live café will show its own numbers.

## Gate results (final code, 2026-12-21)

| Gate | Result |
|---|---|
| `npm run typecheck` | Pass, no errors |
| `npm run lint` | Pass, no warnings |
| `npm test` | **157 tests, 157 pass** (139 before; 18 new in `grouping-note`, `starter-items`, `merge`, `hero-week`) |
| `npm run build` | Pass. `/` is now server-rendered on demand (it was static), and there is a new `/api/status` route |

The new migration was also applied, together with the four existing ones, to a throwaway local Postgres 15, and its functions were exercised by role. Results:

- Staff, a stranger and anon are all refused.
- The demo shop, a merge across shops and a merge of an item into itself are refused.
- An owner merge moves the requests, keeps the earlier stocked date and keeps the owner's price.
- Undo restores both items exactly, and a second undo is refused.
- `add_starter_items` skips names the shop already has and refuses bad input.

## What changed, item by item

### F1: honest AI status

- `ai.ts` now remembers whether Bedrock **answered** the last call on this server instance. Before, `aiAvailable()` only checked that a model id was configured, and on the live app it is configured while Bedrock refuses every call.
  - `aiOn()` is true only after a real answer.
  - `checkAi()` reuses a result under 10 minutes old. Otherwise it sends one 2-token request, at most once every 10 minutes per instance, with a 4 s timeout.
- `POST /api/asks` returns `aiOn` in both its new-request and duplicate replies.
- `GET /api/status` returns `{ aiOn }`, has `no-store`, and reads no shop data.
- On the counter, the result line comes from `groupingNote()`, in English and Arabic. It credits AI only when the AI grouped the request. A new item made while AI is off says so and points to merging.
- On the landing page, the try-it box, the FAQ ("Does it understand my language?", "What does the AI actually do?", "Where do the prices come from?"), How it works step 2 and the grouping scene now say "when AI grouping is on".
  - Fix list item 1 is done because it sits in the same FAQ: "What if the internet drops?" now describes the offline queue.
- The sample café's owner page has a status chip and a one-line explanation, in English and Arabic.
- `README.md` and `docs/agent-toolkit-proof.md` describe the three grouping steps honestly. The proof says plainly that Bedrock is wired but refused on the live app as of 21 Dec.

### F2: multilingual starter dictionary

- `src/lib/starter-items.ts` holds 25 to 27 items for each of café, pharmacy, grocery and bakery. Each has an English name, an Arabic name and 5 to 8 words. Shared items (oat milk, coconut water, gluten-free bread and cake, almond croissant, phone charger) are defined once. There are no prices.
- Tests check that:
  - there are 23 to 28 items per kind, each with an Arabic name, an Arabic word and 5 to 10 words;
  - no word or name belongs to two items of the same kind;
  - none of 45 common brand names appears;
  - cross-script asks land on one item through the existing `findKnownWord`;
  - "other" shops get nothing.
- At sign-up and on "Add a shop", a checked box, "Start with common requests (recommended)", appears for the four kinds that have a list. It is hidden for "Something else".
  - After the shop is saved, the browser calls the new `add_starter_items` RPC with the list.
  - If that call fails, the shop still opens, empty as before. The error goes to the console only.
- In the migration:
  - `add_starter_items(p_shop, p_items)` is security definer and owner or manager only. It refuses the demo shop, allows at most 40 items and 12 words, enforces length caps, and skips names the shop already has.
  - The sample café's oat milk latte, matcha, gluten-free cake, decaf, almond croissant and coconut water get extra French, Spanish and Franco-Arabic words. This is a new migration; no applied migration was edited.

### F3: merge items

- In the migration, `merge_items(p_source, p_target)`:
  - is security definer and owner or manager only;
  - requires the same shop, refuses the demo shop and refuses a merge of an item into itself;
  - locks both rows in a fixed order.

  It moves every request to the target, then appends the source's names and words to the target's (case-insensitive, no repeats, at most 80). It applies the price rule and keeps the earlier `stocked_at`, then deletes the source. It returns a snapshot for undo.
- `unmerge_items(p_snapshot)` recreates the source with its old id, restores the target's fields and moves back only the listed requests that are still on the target. Requests recorded since the merge stay where they are.
  - The snapshot comes from the browser, so the function checks that the caller is owner or manager of the target's shop, that the source id is free, and the sizes. Column checks still apply.
- `mergeLines()` in `src/lib/merge.ts` applies the same rules in memory for the sample café, including chains (a into b, then b into c). It has 6 tests.
- **The `proof.ts` check:** a merged stocked item keeps the earlier stocked date, and `stockProof` then counts both items' requests before and after it (tested). In the browser, the proof rows of a stocked item are remapped when a demo merge touches them, and the merged-in item's requests are added from the week's rows.
- The UI:
  - "Merge…" under each stock line, for owner, manager and the demo; staff never see the report;
  - a dialog with a filter (matching names and known words) and a radio list in both languages;
  - a 10-second toast, "Merged “X” into “Y”." with Undo.

### U1: landing hero

- `app/page.tsx` is a server component.
  - It runs the same hourly demo refresh as the other sample pages, then reads the café's last 15 days with the server client, as `/c/cafe-nour` already does.
  - It builds a small `HeroWeek` summary: totals, the top 4 items and 3 words.
  - If the read fails or takes over 2.5 s, the page falls back to today's browser fetch.
- The summary is computed once on the server and sent as figures. The browser does not recompute it, because the report uses local calendar days and the visitor's time zone could differ from the server's, which would cause a hydration mismatch.
- `HeroReceipt` shows:
  - the shop line;
  - "Turned away **N** requests this week" and the total in large figures;
  - "3 ways of asking, one item:" with three chips that settle into place (1.2 s, CSS only, none with reduced motion);
  - the first item highlighted, with the next three items on a dotted rule;
  - the input "Type what a customer asked for…". Enter goes to `/c/cafe-nour?said=…`, and it also works as a plain GET form with no JavaScript.
- The counter page reads `?said=`, cleans it and fills the field. Nothing is recorded until Record is pressed.
- The count-up starts at the real total minus 10% (`countStart`) and ends on the real figure. Screen readers always get the real figure.
- The closing figure further down uses the same total and start. Fix list item 3 ("EGP 0" at first paint) is closed for both.
- On phones the torn edge is gone, the stage has an even inset and the hero copy is a little tighter.

## Screenshots

All 19 are in [`docs/screenshots-first-three/`](screenshots-first-three/). They were taken with headless Chrome at 360 px (2x) and 1440 px.

| Screen | 360 px | 1440 px |
|---|---|---|
| Landing hero, settled | `landing-hero-360.png` | `landing-hero-1440.png` |
| Landing hero at 0.9 s (count-up and chips mid-motion) | `landing-hero-360-at-0.9s.png` | `landing-hero-1440-at-0.9s.png` |
| Landing hero, server HTML only (no JavaScript) | `landing-hero-360-no-javascript.png` | |
| Landing hero, reduced motion | | `landing-hero-1440-reduced-motion.png` |
| Counter opened from the hero field | `counter-360-from-hero.png` | `counter-1440-from-hero.png` |
| Counter, new item with AI off (the honest line) | `counter-360-new-item-ai-off.png` | `counter-1440-new-item-ai-off.png` |
| Counter, "halib shofan" landing on Oat milk latte | `counter-360-known-word.png` | `counter-1440-known-word.png` |
| Owner's week with the AI status chip | `owner-week-360.png`, `owner-week-360-arabic.png` | `owner-week-1440.png` |
| Merge dialog | `owner-week-360-merge-dialog.png` | `owner-week-1440-merge-dialog.png` |
| After a merge, with Undo | `owner-week-360-merged-toast.png` | `owner-week-1440-merged-toast.png` |

How they were made: the `aws amplifygen3` CLI extension is not installed on this machine, so `aws amplifygen3 local run` was not available. Instead I used a throwaway stand-in:

- a local Postgres 15 with all five migrations;
- PostgREST in Docker;
- a 30-line gateway mapping `/rest/` to PostgREST and answering auth as signed out.

The app ran from a production build. Everything was stopped and removed afterwards. **Nothing was read from or written to the live database**, and no request was recorded on the live counter.

## What Ahmed should review

1. **The migration** `migrations/20261222100000_merge_and_starter_items.sql` adds three functions and updates six demo items' known words. It changes no tables.
   - `unmerge_items` trusts a browser snapshot within what an owner or manager can already do. Check you are happy with that.
   - It has only run on plain Postgres 15 with a stub `auth.uid()`, not on Amplify's managed Postgres.
2. **The landing page is now dynamic.** Every visit reads the database (two queries) and may run the hourly demo refresh. The 2.5 s timeout protects the page, but check its speed on preview.
3. **`/api/status` and Bedrock cost.** Once Bedrock works, the status chip can send one 2-token request per server instance every 10 minutes while people view `/demo`. At Nova Lite prices that is well under a cent a month per instance, but it is not zero.
4. **The count-up starts 10% below the real figure**, as the proposal asked. Without JavaScript, a visitor sees that lower figure (screen readers get the real one). If you prefer the real figure in the server HTML, change it in `HeroReceipt` and `Closing`; it is one line each.
5. **The starter words** were written by me, not by native speakers of each language. Please read the Franco-Arabic and Egyptian Arabic words in particular (for example "3eish sen", "ahwa torky", "laban men gher lactose").
6. **Brand names already in the app (pre-existing, not changed, outside these four items):**
   - the seed's known words "oatly" and "iphone cable";
   - the try-it box's default "oatly";
   - "panadol", "oatly" and "cargador iPhone" in the landing marquee and the grouping scene (`landing/asks.ts`).

   They clash with the "no third-party trademarks" limit; worth a follow-up fix.
7. **Unused files kept:** `HeroStage.tsx` (the old ticker) and `hero.css` are no longer imported. They were not deleted, per the brief.
8. **Untracked files not committed:** `200` (looks like stray command output), `docs/demo-video-flow-prompts.md` and `docs/demo-video-script.md`. I left them as they were.
9. **Sign-up now waits for the starter items** (one RPC call) before opening the shop. On a slow connection that adds a moment after "Create".

## What I could not verify

- **Amplify's real backend.** I did not check against the real gateway:
  - SigV4 as `service_role` bypassing RLS;
  - the schema reload after the migration;
  - the real auth session in the browser.
- **Starter items through real sign-up.** The local auth stand-in was always signed out, so the browser path (sign up, create shop, `add_starter_items`) did not run end to end. The SQL was tested directly as the owner.
- **A merge on a real shop from the browser.** The demo's in-memory merge was tested in the browser; the database merge and undo were tested in SQL.
- **The Bedrock-on path** (`aiOn: true`, "Grouped by AI", the chip saying "on"). Bedrock refuses on the live account, and no model was configured locally.
- **A real phone.** The screenshots are headless Chrome at 360 px.
- **Time-zone edge.** The hero counts the week in the server's time zone, and `/demo` in the visitor's. Near midnight the two can differ by a few requests.
- The AWS documentation and skill tools named in CLAUDE.md were not available in this session. No AWS command was run.
