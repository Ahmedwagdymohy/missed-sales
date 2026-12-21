# Improvement proposals: Missed Sales

Written 2026-12-21 by Opus Claude. **These are proposals only.** Nothing here has been built, migrated, deployed or committed. Ahmed picks what gets built.

## What this is based on

- All code in `src/` and `migrations/`, plus `amplify.jsonc` and `package.json`.
- `README.md` and these docs: `spec`, `build-log`, `standards`, `requirements-checklist`, `agent-toolkit-proof`, `ideas`, `designs/enhancement-backlog`. Also `egm_lite_checklist.md` and `egm_lite_diff.patch`.
- The live app at https://missed-sales.amplify.app, captured today with a headless browser at 1440 px and 390 px (`/`, `/c/cafe-nour`, `/demo`, `/signup`). Read-only: nothing was recorded on the live counter.
- The agents-memory vault, which notes that Bedrock `Converse` on nova-lite in eu-north-1 still returned "Operation not allowed" on 2026-12-21.

Every proposal had to fit these limits:

- Free tier only.
- No risk to uptime between 16 Jan and 12 Feb 2027.
- Original assets only, with no third-party trademarks.
- Café Nour keeps working without an account.
- Every Bedrock idea says what happens when Bedrock is unavailable.

## Recommended first three

1. **Make the live app honest about AI, and make grouping across scripts work without it (F1 + F2).** Today the landing page and FAQ say "Amazon Bedrock names it" and "Amazon Bedrock groups what they mean". On the live app Bedrock refuses every call, so a judge who types "كرواسون لوز" can get a new item instead of "Almond croissant". The fix has three parts:
   - a starter dictionary of multilingual words for each shop kind, which needs no AI;
   - an honest status line saying which grouping method ran;
   - copy that says "when AI is on".

   This protects the craft and storytelling scores (judges' trust) and the usefulness score at the same time. Effort: small to medium.
2. **Merge items (F3).** The owner taps two lines and chooses "These are the same". This is the safety net for every grouping mistake, whether Bedrock is on or off. Without it, one wrong grouping stays in the owner's numbers for good. Effort: medium. Needs one new migration with a `merge_items` RPC; the demo version runs in memory.
3. **Landing hero rebuilt around the first 3 seconds (U1).** Render the sample café's real week on the server, so the first paint shows "EGP 6,280 turned away this week" rather than "EGP 0" or an empty card on a phone. Then put one live "type an ask, watch it join" moment above the fold. This is the single biggest UI win. Effort: medium. Front end only.

## Ranking at a glance

Ranked by impact on the judging criteria and on a real shop owner. Each row is weighed against its effort and its risk to uptime.

| # | Idea | Track | Effort | Needs |
|---|---|---|---|---|
| 1 | F1 Honest AI status, and copy that holds whether or not Bedrock is on | Feature (normal) | Small | Copy changes, one status flag in the API reply |
| 2 | F2 Multilingual starter dictionary for each shop kind | Feature (normal) | Small–medium | JSON data file, seeding at shop creation (no migration) |
| 3 | U1 Landing hero: real numbers at first paint, one live ask above the fold | UI | Medium | Server component reads the demo week |
| 4 | F3 Merge items ("these are the same") | Feature (normal) | Medium | Migration with a `merge_items` RPC |
| 5 | U2 Counter: one-tap first, typing second, a clear "it landed" moment | UI | Medium | Front end only |
| 6 | U3 Owner's week on a phone: headline number first, actions in one bar | UI | Medium | Front end only |
| 7 | F4 Arabic everywhere (briefing template, landing, sign-up, share card) | Feature (normal) | Medium | Strings only |
| 8 | B1 "Offer this instead": substitutes the shop already has | Bedrock | Medium | Bedrock, one optional column or a client-only list |
| 9 | F5 Sunday reminder by calendar file, with no cron | Feature (normal) | Small | `.ics` download route |
| 10 | B2 Supplier message in the supplier's language and tone | Bedrock | Small | Bedrock; the current template is the fallback |
| 11 | F6 "Back out of stock" alert on stocked items | Feature (normal) | Small | Pure function in `proof.ts` |
| 12 | U4 Guided judge path on the demo (3 steps, with progress) | UI | Small | Front end only |
| 13 | B3 Themes: "customers want plant-based", not just items | Bedrock | Medium | Bedrock, migration for an `items.theme` column |
| 14 | F7 Supplier per item, and a list split by supplier | Feature (normal) | Medium | Migration: `suppliers` table and `items.supplier_id` |
| 15 | B4 Price from a photo of an invoice or shelf tag | Bedrock | Large | Bedrock multimodal (Nova Lite takes images); no storage needed |
| 16 | F8 Installable counter (web app manifest and icon) | Feature (normal) | Small | `manifest.webmanifest` and an icon; no service worker |
| 17 | B5 Ask your week a question, answered from the numbers only | Bedrock | Medium–large | Bedrock, a number check like the briefing's |
| 18 | U5 Visual identity pass (receipt motif, colour roles, motion budget) | UI | Medium | CSS only |
| 19 | F9 Owner removes a misheard word from an item | Feature (normal) | Small | RPC or an update policy on `known_words` |
| 20 | F10 Four-week sparkline for each item | Feature (normal) | Small | Data is already loaded (36 days) |
| 21 | F11 Neighbourhood demand, aggregated across shops | Feature (normal) | Large | Migration, a privacy design; probably after judging |

The "Fix before judging" list at the end covers small correctness and copy problems found during the scan. They are not ideas, but each one costs points if a judge sees it.

---

## Track 1: UI and UX

### Honest judgement of the current UI

What works:

- The typography is confident ("Count the sales you never made").
- The owner's week at 1440 px is clear and dense, in the right way.
- The Arabic and English layout is careful, and the empty, error and offline states are thorough.

What a first-time visitor sees:

- **The landing page on a phone, at first paint.** There is a headline, a paragraph and a black button. Below them sits a blue block with a sawtooth top edge, holding a card that reads "Café Nour… EGP **0**" over a large empty white area. The rows and the total only appear after JavaScript loads and the count-up runs. Further down, "How it works" opens onto about 1,000 px of solid black around a phone mock-up whose result cards are greyed out until each step is scrolled to. This was in a headless capture, so check it on a real phone. Either way, a visitor scrolling quickly sees zeros and empty space.
- **The landing page at 1440 px.** The hero is good, but the most important object, the stock list, starts halfway down on the right, and its total reads "EGP 0" until it counts up. The "Heard at the counter" ticker box is empty at first paint. Nothing in the first 3 seconds shows the product's one idea: different words becoming one item.
- **The counter on a phone.** It works, but it looks like a form. The sample-café explainer box comes first. Then the input, a "Say it" button and a language dropdown all compete. The chips that matter most at a busy till ("Asked again? One tap") sit below the fold on smaller phones. After a request is recorded, the confirmation is a text block. Nothing makes it feel like it landed.
- **The owner's week on a phone.** Above the first number come:
  - a demo note (4 lines);
  - the title;
  - a two-line finding;
  - four buttons stacked in three rows ("Open the counter", "Share this week", "Export CSV", "Send supplier list").

  The KPI "EGP 6,280" is about 500 px down. Each stock line has up to 7 lines of detail (names, a badge, quoted words, "How grouped", asks before, the monthly estimate and a bar), so six items take about 1,300 px of scrolling. "Gross margin: 25% 35% 50% 100% Revenue" is a finance control sitting in the headline area.
- **Sign-up.** It is clean, but the currency defaults to USD for a page whose sample is in Cairo (it guesses from the browser, so check it). There is also no hint of what happens next.

### U1. Landing hero: the first 3 seconds (rank 3; the biggest UI win)

- **Where:** `src/app/page.tsx`, `src/components/landing/Landing.tsx`, `HeroStage.tsx`, `hero.css`, `useDemoWeek.ts`.
- **Before:** The headline is on the left. On the right, a blue sawtooth block holds a card showing "EGP 0" while the client fetches. On a phone the card is empty until the data loads. The core idea (many words become one item) is shown two sections down, in `GroupingScene`.
- **After:** Changes, in order:
  1. Make `page.tsx` a server component that reads the sample café's week once, with the anonymous client the demo already uses. It hands the numbers to `HeroStage`, so the first HTML already contains the real total and rows.
  2. Change the hero to a single column on a phone, and give the right column on desktop one "receipt" card:
     - **Top line:** "Café Nour turned away **53** requests this week · **EGP 6,280**", in large figures.
     - **Middle:** three ask chips in three scripts ("oatly", "حليب شوفان", "oat latte") slide into a single row, "Oat milk latte · 14 asks · EGP 2,030". This is a 1.2 s CSS animation, played once and skipped with reduced motion.
     - **Bottom:** an inline input reading "Type what a customer asked for…". Pressing Enter sends the visitor to `/c/cafe-nour?said=…` with the words already filled in.
  3. Keep the count-up, but start it from the real number minus 10 %, not from 0. A paused or blocked script then still shows a believable figure.
  4. Drop the sawtooth edge on phones; on narrow screens it reads as a broken image.
- **What changes for the visitor:** In 3 seconds they know what is counted (turned-away asks), what it costs (money) and what is clever about it (any language becomes one item). They can try it without scrolling.
- **Effort:** Medium (2–3 days with screenshots at 360 and 1440 px).
- **Needs:** No migration and no new route. Server rendering already happens on `/c/[code]`, so the pattern exists. Uptime risk is low: if the server read fails, it falls back to today's client fetch.

### U2. Counter: one tap first, typing second (rank 5)

- **Where:** `src/components/counter/Counter.tsx`, `counter.css`, `strings.ts`, `src/app/c/[code]/page.tsx`.
- **Before:** The order is: demo explainer, "What did they ask for?", input with "Say it", a "Listen in" dropdown, a hint, the Record button, "Asked again? One tap" chips, then "Recorded on this phone".
- **After:**
  1. **Top:** the shop name and one line, "Customer wanted something you don't have?"
  2. **Chips first.** A 2-column grid of large tap targets (at least 56 px tall) for the shop's 6–8 most-asked items, each with its count. One tap records it, and the count ticks up with a short pulse.
  3. **Then the input, as one bar.** The text field, a round microphone button inside it (with the language as a small badge on the mic, tapped to change), and Record as the bar's send arrow. The "Listen in" dropdown moves into the mic's menu.
  4. **A result toast** slides up from the bottom: "✓ Oat milk latte · 15th time this week" with an Undo pill. It stays 5 s and is announced by `aria-live` as today. The line "Grouped by close spelling / remembered word / AI" goes in smaller text under it, and it is the honest place to show F1's status.
  5. **On the sample café,** the explainer box becomes a slim dismissible banner: "Sample café · try 3 asks, then see the owner's week →". A three-dot progress indicator fills as the visitor records.
  6. **For a new shop with no items yet,** show starter chips from F2's dictionary for its kind, such as "Oat milk" or "Gluten-free" for a café and "Children's paracetamol" for a pharmacy. The counter is then never an empty form.
- **What changes for the user:** At a busy till most asks are repeats, so a repeat ask takes one tap. The success moment is clear even from arm's length.
- **Effort:** Medium.
- **Needs:** Front end only. Keep every send, queue and undo code path as it is, and change only the layout and the result presentation. The offline queue logic in `lib/queue.ts` is not touched.

### U3. Owner's week on a phone: the number first (rank 6)

- **Where:** `src/components/report/WeekReport.tsx`, `StockList.tsx`, `report.css`, `OwnerShell.tsx`, `DemoShell.tsx`.
- **Before:** The order is: demo note, title, finding, 4 stacked buttons, then the KPIs, with the margin pills in the KPI card. Stock lines are about 220 px each.
- **After:**
  1. **The hero block** is one card: "This week you turned away **EGP 6,280**" in large figures, "+EGP 1,600 vs last week" in red, and the finding sentence under it. The demo note shrinks to a "Sample café" pill next to the title.
  2. **Actions:** one primary button, "Send supplier list". Share, Export CSV and Open counter move into a "⋯" menu on a phone, and stay inline on desktop. On a phone the primary button becomes a sticky bottom bar after the hero is scrolled past.
  3. **Margin control:** it moves out of the headline into the "monthly" figure as a small tappable chip: "≈ EGP 9,451 / month profit at 35% margin ▾".
  4. **Stock lines, collapsed by default on a phone:**
     - rank;
     - name, plus the Arabic name on the same line;
     - a Rising or New badge;
     - "14 asks";
     - **EGP 2,030** on the right;
     - the bar.

     Tap a line to open it and see the words used, "How grouped", the monthly estimate, the price editor and "Mark stocked". The first line starts open. Six items then fit in about 500 px.
  5. **The briefing** ("This week in three lines") becomes three compact rows with icons (order, rising, quiet). It sits under the hero on a phone, not before the KPIs.
- **What changes for the user:** An owner checking on Sunday sees the money and the first thing to order without scrolling, and can send the list with one thumb.
- **Effort:** Medium.
- **Needs:** Front end only. The desktop layout stays almost as it is; it is already good.

### U4. A guided judge path on the demo (rank 12)

- **Where:** a new small `DemoPath` component used by `Counter.tsx` (demo only), `DemoShell.tsx` and `Landing.tsx`. State is kept in `localStorage` under the existing visitor tag.
- **Before:** A judge has to read the explainer box to know they should record 3 asks and then switch pages. The landing page offers two routes ("Try the sample café's counter" or "Or open the owner's week") with no order between them.
- **After:** A slim 3-step strip on the demo pages reads "① Be the customer → ② See it grouped → ③ Read the owner's week". Each step ticks when it is done. When step 3 is reached, the owner's week highlights the judge's own asks with the existing "You" pill and scrolls to the first one.
- **What changes for the user:** Judges follow the demo story in the spec ("the judge is the customer") without having to read instructions.
- **Effort:** Small.
- **Needs:** Front end only.

### U5. Visual identity pass (rank 18)

- **Where:** `globals.css`, `landing.css`, `report.css`, `counter.css`, `Mark.tsx`, `share-card.ts`.
- **Before:**
  - **Colours:** an off-white background, black buttons and one blue (`#1f5fc4`-ish) used for money, bars, the hero block and active states. Red is used only for "worse than last week".
  - **Look:** it reads as a careful generic SaaS. Nothing ties it to a shop counter.
- **After:**
  - **One motif, used consistently:** the receipt. A thermal-receipt edge sits on the hero card, the share card and the supplier dialog. Money figures go in a tabular monospace numeral style ("EGP 6,280" like a printed total), with a dotted rule between line items. It fits the product ("the receipt your till never printed"), is original, and is drawn in CSS with no image assets.
  - **Colour roles:**
    - blue: actions and "this week";
    - a warm red-orange: money lost;
    - green: money recovered, which the proof panel already uses;
    - grey: "before".

    Today blue means both "money lost" and "click here".
  - **Motion budget:** one signature motion (asks flying into an item) used in three places (hero, counter toast, grouping scene). Remove the magnetic pull on the buttons, which tests as a gimmick on a trackpad. Keep `prefers-reduced-motion` everywhere.
  - **Wording on the owner's side:** "turned away" goes in the headline and "asks" everywhere after. Today "requests", "asks" and "times" are mixed.
- **What changes for the user:** The app looks like it was designed for this problem, which helps the "craft" score. The money reads at a glance.
- **Effort:** Medium.
- **Needs:** CSS and string changes only. Rebuild the share card PNG to match.

---

## Track 2: New features

### Bedrock-powered features

Shared rule for all of them: Bedrock answers are checked before they are used, the same way grouping and the briefing do it today. When `aiAvailable()` is false, the call fails or times out (8 s), or a check fails, **the feature hides itself or uses a deterministic template. It never shows an error or an empty box.** Cost stays bounded with the same pattern as the briefing route: a cache keyed by the facts, a budget for each server instance, and one call per new input.

#### B1. "Offer this instead": substitutes the shop already has (rank 8)

- **What:** When an ask is recorded, the counter can say "Offer instead: almond milk latte (in stock)". In the owner's week, each item gets a line: "When customers ask for oat milk, offer almond milk." Bedrock is given the ask and a list of items the owner marked as on the shelf, and answers with strict JSON, `{"offer": "<id>" | null}`. The id must be in the list.
- **Where:** `src/lib/server/ai.ts` (new `suggestSubstitute`), the `POST /api/asks` reply (an optional `offer` field), the counter result toast (U2), and the `StockList` detail.
- **What changes for the user:** It turns a lost sale into a saved one at the moment it happens. This is the first feature that earns money on the day, rather than reporting money lost.
- **Effort:** Medium.
- **Needs:** Bedrock, and a list of what is on the shelf. The cheapest source is items with `stocked_at` set, plus a short free-text "we sell" list on the shop: either a migration for `shops.sells text[]`, or v1 using stocked items only, with no migration.
- **When Bedrock is unavailable:** no "Offer instead" line at all, and the counter behaves exactly as today. An owner can set a substitute by hand in the item detail. That needs one `items.substitute_id` column, which also makes a rule-based fallback possible.

#### B2. Supplier message in the supplier's language and tone (rank 10)

- **What:** "Send supplier list" offers "Write it for my supplier". Bedrock rewrites the existing order (`supplierMessage()` output) as a short, polite WhatsApp message in Arabic, English or the supplier's language. Item names and quantities are swapped for placeholders before the call and put back afterwards, so the model cannot change an item or a number. This is the briefing's proven pattern (`placeholderFacts` / `parseBriefing`).
- **Where:** `SupplierDialog.tsx`, a new `POST /api/supplier-message` (shaped like `api/briefing/route.ts`), and `ai.ts`.
- **What changes for the user:** It removes the last bit of friction between "the app told me" and "I ordered it".
- **Effort:** Small (the pattern exists).
- **Needs:** Bedrock.
- **When Bedrock is unavailable:** the button is hidden and the current template message is used, unchanged.

#### B3. Themes: what customers keep wanting (rank 13)

- **What:** Bedrock tags each new item with one of about 15 fixed themes, such as plant-based milk, gluten-free, sugar-free, cold drinks, phone accessories or children's medicine. The tag is set once per item, when the item is created, in the same call that already names it. That means **no extra call**: add a `"theme"` key to the existing grouping JSON. The owner's week gets a "Themes" panel: "Plant-based: 23 asks across 3 items, EGP 3,105." Café Nour would show plant-based (oat milk latte), gluten-free and sugar-free at once.
- **Where:** `ai.ts` (`INSTRUCTIONS` and `parseVerdict`), `group.ts` (save the theme), `report.ts` (a pure `themesOf()` with tests), and a new `ThemePanel.tsx`.
- **What changes for the user:** It shows a business decision ("add a plant-based range") rather than a single product. Stronger for the "usefulness and impact" story.
- **Effort:** Medium.
- **Needs:** Migration: `items.theme text check (theme in (...))`, nullable. The demo seed gets themes by migration, so the panel works on Café Nour **even with Bedrock off**.
- **When Bedrock is unavailable:** new items have no theme. The panel shows themes only for tagged items, and hides itself when fewer than 2 themes have asks. The owner can set a theme from a dropdown in the item detail.

#### B4. Price from a photo (rank 15)

- **What:** In the item detail, the owner can choose "Set price from a photo". They take a photo of a supplier invoice line or a competitor's shelf tag, and Bedrock (Nova Lite accepts images through Converse) reads the price for that item. The owner confirms before saving, and the price is stored as `owner`. The image is sent from memory and **never stored**, so no Storage bucket is needed.
- **Where:** `StockList.tsx` price editor, a new `POST /api/price-from-photo` (size cap of about 1.5 MB, signed-in owner or manager only), and `ai.ts`.
- **What changes for the user:** Getting from "est." prices to real ones is the biggest accuracy gap in the money figure. This removes the typing.
- **Effort:** Large. It needs image upload validation, an auth check in the route, and careful testing with Arabic invoices.
- **Needs:** Bedrock with image input. The build log notes that invoice photos are waiting on Bedrock. Textract is not offered in eu-north-1, so Bedrock is the only route.
- **When Bedrock is unavailable:** the photo button is hidden and price entry is manual, as today.
- **Note:** high value for real owners, but the least likely to be demo-able. Do it last of the Bedrock ideas.

#### B5. Ask your week a question (rank 17)

- **What:** A single input under the briefing: "Ask about this week". It offers 3 suggested questions ("What should I order for the weekend?", "Which item is growing fastest?", "What did I recover by stocking cold brew?"). The server sends Bedrock only the week's computed facts (the same JSON the browser already has, as the briefing does). The answer must pass the briefing's number check: every number in it must appear in the facts.
- **Where:** a `WeekQuestion.tsx` component, a new `POST /api/week-question` (rate-limited like `briefing`), and `ai.ts`.
- **What changes for the user:** Owners ask questions instead of reading tables.
- **Effort:** Medium to large. The answers must be constrained so they cannot invent numbers, and reusing `parseBriefing`'s checker only partly fits free-form questions.
- **Needs:** Bedrock.
- **When Bedrock is unavailable:** the 3 suggested questions are still there, answered by deterministic functions over `WeekReport` (the fastest-growing item, the top 3 to order, the recovered total). Free-typed questions are hidden. This keeps something useful on screen either way.

#### Other Bedrock ideas considered and not recommended

- **Grouping by meaning across shops for neighbourhood demand:** a privacy and scale problem; see F11.
- **Voice transcription through Bedrock:** the browser's speech API already does this at no cost.
- **AI-written marketing posts ("Now in stock: oat milk!"):** off the core story and a moderation risk.

### Normal features (no AI)

#### F1. Honest AI status, and copy that holds either way (rank 1)

- **What:**
  1. The `POST /api/asks` reply already carries `matchedBy`. Also return `aiOn: aiAvailable()`.
  2. The counter result says how the ask was grouped ("Matched a word heard before", "Matched by close spelling", "New item: the AI is off, so the owner can merge it later").
  3. The landing page, FAQ and the `TryIt` message ("Record it and Amazon Bedrock names it…") are rewritten so they are true in both states: "When AI grouping is on, Amazon Bedrock joins it to the item it really is, in any language. Without it, words the shop has heard before and close spellings are grouped, and the owner can merge the rest."
  4. On `/demo`, a small status chip reads "AI grouping: on / off", using the same flag from a tiny `GET /api/status`.
- **Where:** `api/asks/route.ts`, `Counter.tsx` and `strings.ts`, `Landing.tsx` (`QUESTIONS`, `TryIt`), `HowItWorks.tsx`, `README.md`, `docs/agent-toolkit-proof.md`.
- **What changes for the user:** Judges are never shown a claim the live app contradicts. The rules say that "claims in the article and video must be true and shown working" (standards §9).
- **Effort:** Small.
- **Needs:** No migration. One small route.

#### F2. Multilingual starter dictionary for each shop kind (rank 2)

- **What:** A hand-curated JSON file in the repo, for example `src/lib/starter-items.ts`. It has about 25 common turned-away items for each kind (café, pharmacy, grocery, bakery). Each item has an English name, an Arabic name and 5–10 known words across English, Arabic, Franco-Arabic, French and Spanish, and no price. A café entry might be "Oat milk": oat milk, oatly-style spellings without the brand name, حليب شوفان, حليب الشوفان, halib shofan, lait d'avoine, leche de avena. When an owner creates a shop, these are offered as "Start with common requests? (recommended)". If accepted, they are inserted as items with `price_source = 'none'` and the known words filled. Grouping then crosses scripts from the first day **without Bedrock**, through the existing known-word step.
- **Where:** `src/app/shops/new/page.tsx` and `ShopFields.tsx` (a checkbox), plus a server action or the existing insert path. The demo café's seed can also receive a few extra known words through a new migration.
- **What changes for the user:** "كرواسون لوز" lands on "Almond croissant" whether or not Bedrock is reachable. It also means fewer Bedrock calls when it is reachable. New shops' counters show useful chips straight away (U2).
- **Effort:** Small to medium. Most of the work is writing a good word list. It must use no brand names, because of the trademark rule.
- **Needs:** No migration for new shops (items and `known_words` exist). An optional new migration adds extra known words to the demo seed. Never edit an applied migration.

#### F3. Merge items: "these are the same" (rank 4)

- **What:** In the owner's week, a "Merge…" action on an item opens a picker of the shop's other items. Choosing "Merge *Oat latte* into *Oat milk latte*":
  - moves all asks to the target;
  - adds the source's known words to the target's;
  - keeps the target's price, or the owner's price if only the source has one;
  - deletes the source item.

  It all happens in one transaction. A 10-second Undo toast keeps a copy of the source row in memory and calls a `split` RPC; or v1 has no undo and asks for confirmation first.
- **Where:** `StockList.tsx` (the action), a `MergeDialog.tsx`, and a migration with `public.merge_items(p_source uuid, p_target uuid)`. It is security definer and checks that `shop_role(...)` is owner or manager on both items and that both belong to the same shop. It is never allowed on the demo shop.
- **What changes for the user:** Every grouping mistake (Bedrock off, a model error, or a staff typo the fuzzy match missed) can be fixed in two taps. Every later ask in either spelling then goes to the right item, because the words are merged. It also makes the honest copy in F1 true ("the owner can merge it").
- **Demo:** on Café Nour the merge runs in memory, like the demo's price and stocked toggles today. Each visitor sees their own merge and nobody else's.
- **Effort:** Medium.
- **Needs:**
  - a new migration (a function only, no table change);
  - a pure `mergeLines()` for the demo's in-memory merge, with tests;
  - a check that `proof.ts` handles a merged stocked item (keep the earlier `stocked_at`).

#### F4. Arabic everywhere (rank 7)

- **What:** Close the open item from the build log (2026-12-11, item 9):
  - the briefing's three template sentences in Arabic, using the plural forms already written in `report/strings.ts`;
  - the landing page;
  - sign-up and log-in;
  - `/shops` and `/shops/new`;
  - the QR page body;
  - the share card PNG.

  The supplier message is already bilingual.
- **Where:** `src/lib/briefing.ts` (`templateBriefing` with a `lang`), `Briefing.tsx`, `landing/*`, `auth/*`, `app/shops/**`, `share-card.ts`.
- **What changes for the user:** The spec's first user ("starting in Egypt… staff speak Arabic") gets a fully Arabic product. For judges it shows craft: the Arabic switch never leads to an English screen.
- **Effort:** Medium (mostly strings, plus tests for the Arabic briefing).
- **Needs:** Nothing new. When Bedrock is on, the AI briefing rewrite stays English-only until a number check for Arabic is written; the Arabic template is shown in Arabic.

#### F5. Sunday reminder by calendar file (rank 9)

- **What:** Gen 3 has no cron, so the weekly email in the spec is out of scope. Instead, the owner's week offers "Remind me every Sunday". It downloads an `.ics` file with a repeating weekly event, "Check what Café X turned away", at 9:00, with the link to `/shops/<id>`. The phone's calendar does the scheduling.
- **Where:** `GET /shops/[id]/reminder.ics` (a route handler, no data read beyond the id in the URL), and a button in the owner shell.
- **What changes for the user:** The weekly habit the product depends on gets a nudge, at no cost.
- **Effort:** Small.
- **Needs:** A new route, with nothing secret in it.

#### F6. "Back out of stock" alert (rank 11)

- **What:** For an item marked stocked, if asks come back after the drop that `stockProof` measured (for example 3 or more in 7 days after stocking), the proof panel shows "Customers are asking for cold brew again: 3 times since Tuesday. Out of stock again?" with a "Reorder" button that adds it to the supplier list.
- **Where:** `src/lib/proof.ts` (a new status `"back"`, with tests), `ProofPanel.tsx`, `SupplierDialog.tsx`.
- **What changes for the user:** "Stocked" stops being a one-off tick and becomes a loop, which strengthens the "proof the app helps" story.
- **Effort:** Small.
- **Needs:** Nothing new.

#### F7. Supplier per item, and a list split by supplier (rank 14)

- **What:** The owner can give a supplier (name, WhatsApp number) to an item. "Send supplier list" then produces one message for each supplier, each with its own WhatsApp button (`wa.me/<number>?text=…`).
- **Where:** a migration with a `suppliers` table (shop_id, name, phone) and `items.supplier_id`, RLS following `shop_role`; plus `SupplierDialog.tsx` and the `StockList.tsx` detail.
- **What changes for the user:** Real shops order from 3–5 suppliers, and one combined list has to be split by hand.
- **Effort:** Medium.
- **Needs:** A migration. It stores phone numbers, so it is personal data: limit them to owner and manager, and keep invented data only on the demo.

#### F8. Installable counter (rank 16)

- **What:** A web app manifest and an original icon, so "Add to Home screen" puts the shop's counter on the till phone as an app that opens at `/c/<code>`. **No service worker:** the build log decided against one, and this keeps the decision. The QR page tells staff "Add this to your home screen".
- **Where:** `src/app/manifest.ts` (a Next.js metadata route), an icon in `public/`, and a line on `shops/[id]/qr`.
- **What changes for the user:** Staff find the counter in one tap instead of rescanning the QR code.
- **Effort:** Small.
- **Needs:** Nothing new. One catch: a manifest is set for the whole site, so `start_url` cannot be per shop. The counter remembers its last code in `localStorage`, and `/c` redirects to it.

#### F9. Owner removes a misheard word (rank 19)

- **What:** In the "How grouped" list on an item, each word gets a "Not this item" action. It removes the word from `known_words`, so it stops being matched there, and optionally moves its asks to a new item or into another item through F3.
- **Where:** `StockList.tsx`, and a migration with an RPC `forget_word(p_item, p_word)` (owner or manager). The `items` update policy deliberately keeps `known_words` server-only.
- **What changes for the user:** It closes the open issue in the build log ("Undo leaves a misheard phrase in the item's learned words").
- **Effort:** Small, or medium together with F3.
- **Needs:** A migration (function only).

#### F10. Four-week sparkline for each item (rank 20)

- **What:** A small 5-bar sparkline (the 4 earlier weeks plus this week) on each stock line, explaining the "Rising" badge visually.
- **Where:** `report.ts` (add `weekly: number[]` to `ItemLine`, from the asks already loaded over `HISTORY_DAYS = 36`, with tests), and `StockList.tsx`.
- **What changes for the user:** "Rising" becomes something the owner can see.
- **Effort:** Small.
- **Needs:** Nothing new.

#### F11. Neighbourhood demand (rank 21; after judging)

- **What:** The business angle in `ideas.md`: "200 requests for oat milk in Maadi this month", built from shops that opt in, counted only when an area has at least 5 shops.
- **Why it is last:**
  - it needs many shops;
  - it needs grouping across shops by meaning, which needs Bedrock or a shared dictionary (F2 helps);
  - it needs a privacy design and an opt-in flag (a migration).

  It cannot be shown honestly to judges with one sample shop. Mention it in the article as the roadmap rather than building it.

---

## Fix before judging (found during the scan; not new ideas)

These are small, but a judge can see each one.

1. **FAQ: "What if the internet drops?" is wrong.** `Landing.tsx` says the counter "keeps the words in the box, so staff can press Record again". The counter has queued offline since backlog item 8. Rewrite: "Requests are saved on the phone and sent when it's back online, as long as the counter page stays open."
2. **AI claims while Bedrock is refused.** Covered by F1. The places to change:
   - `TryIt` ("Amazon Bedrock names it");
   - FAQ answers 2 and 4;
   - How it works, step 2;
   - `README.md` ("How it works");
   - `docs/agent-toolkit-proof.md`, which describes the Bedrock pipeline as running.
3. **"EGP 0" at first paint** in the landing hero and the closing counter; covered by U1. A judge scrolling quickly or on a slow phone sees a zero.
4. **Mobile "How it works":** about 1,000 px of black around the phone mock-up, with greyed-out cards in the headless capture. Check on a real phone. If it is real, shorten the pinned section on narrow screens or drop the pin.
5. **Build log "Running costs: Nothing deployed yet"** is out of date. The app has been live since 11 Dec, and the article needs the cost figure (requirements checklist).
6. **Rate-limit IP hop mismatch** (build log, open): `briefing` uses the right-most `x-forwarded-for` hop and `asks` the left-most. Make them agree before judges arrive in numbers.
7. **Sign-up currency default:** check that an Egyptian browser gets EGP, not the USD that the headless capture got. Show the guess as "We guessed EGP from your browser".

## What I deliberately left out

- **Scheduled email, push notifications, SMS:** they need cron, SES or SNS setup, or paid services. They risk the free tier and uptime.
- **A service worker for full offline use:** a decision already made, and a caching bug during judging could break the live app.
- **POS integration, payments, a chains plan:** out of scope in the spec, and not demo-able.
- **Any new animation library or image assets:** the current CSS and requestAnimationFrame approach is enough, and new image assets bring licensing risk.

## Suggested order if Ahmed wants a plan

- **Week 1 (before 15 Jan):**
  - the fix list;
  - F1 + F2;
  - F3;
  - U1.
- **Week 2:**
  - U2 + U3 + U4;
  - F4 (briefing in Arabic first);
  - F6.
- **Only if Bedrock is confirmed working on the `amplify` account:** B2, then B1, then B3 (B3's seeded demo themes can ship without Bedrock).
- **After judging:** B4, B5, F7, F11.

Every change: a feature branch, the gates (`typecheck`, `lint`, `test`, `build`), screenshots at 360 and 1440 px, deploy to `preview` first, and production only with Ahmed's yes. Freeze production from 15 Jan to 12 Feb except for fixes.
