# After the first three: the field, and what to build next

Written 2026-12-21 by Opus Claude. This responds to Ahmed's field scan (`/tmp/missed-sales-competitor-scan.md`, 173 projects) and his beat-the-field plan (`/tmp/missed-sales-beat-the-field.md`), now that F1, F2, F3 and U1 are built on `feat/f1-f2-f3-u1` (see [build-report-first-three.md](build-report-first-three.md)). Proposal IDs refer to [improvement-proposals.md](improvement-proposals.md).

## 1. First, what the scan gets wrong about our project

The scan's "Missed Sales as submitted" section describes a project that is not ours:

| | The scan's entry | Ours |
|---|---|---|
| Builder Center page | builder.aws.com/project/3Nm2mD1gLMi6zfvVGtqzUs0gg2L/missed-sales, published 21 Dec, 1 like | **Not published yet** |
| Demo | main.d2drcq7w1b0oyn.amplifyapp.com | https://missed-sales.amplify.app |
| Repo | github.com/Ahmedgamaleldin2/missed-sales | https://github.com/Ahmedwagdymohy/missed-sales |

So its "Gaps on page" list is about that page, not ours: no video link, no pricing, no traction, no tests, no costs, no team. Several of those are still true of us, but for our own reasons (section 2), and two are not:

- **"No tests."** We have 157 automated tests (139 before this branch). We simply have no public page yet that says so.
- **"Bedrock Nova Lite normalizes/groups"** describes their claim. On our live app Bedrock refuses every call; F1 now says so honestly.

Some items in the beat-the-field plan are already built here:

| Plan item | Where it already is |
|---|---|
| Offline-first queue | Backlog item 8: requests are saved on the phone and sent later |
| Quick-pick chips of frequent misses | "Asked again? One tap" on the counter |
| Restock list export (CSV, WhatsApp) | "Export CSV" and "Send supplier list" |
| One-tap supplier order draft | The supplier dialog with quantities and a WhatsApp button (template, no AI) |
| Recovered-sales counter after restock | "Mark stocked", then the before/after proof panel and "recovered" money |
| Margin-aware money | The margin pills, though the ranking is by lost money, not by margin |
| Seeded demo, one click, no sign-up | Café Nour, from the landing page; U1 now shows its real week at first paint |

**The urgent finding: another entry with our name, our pitch and our audience is already published in our category.** Its summary reads almost word for word like our spec: the till records sales, not asks; Arabic "بنادول"; Bedrock Nova Lite normalises; the code owns the money. I can't tell from here whether that is a teammate's draft, a copy, or a coincidence. Ahmed should look at it (read-only, as the scan was) before anything else. Whatever it is:

- Judges will see two "Missed Sales" in commercial-potential. Ours must be **clearly distinguishable in its title and first sentence**, and it must win on evidence.
- Our originality score depends on judges believing we got there first, or at least differently. Our dated build log and Git history are that evidence; keep them public in the repo.
- The multilingual moat is now the clearest difference we can show working: F2 groups across scripts with no AI, and the hero shows three ways of asking in two scripts. Lean on it in the title and tagline, as the scan's last checklist line says. One working title: "Missed Sales: the requests your till never hears, in any language".

## 2. The scan's gap checklist after these three

| Gap (scan) | Status after F1, F2, F3, U1 | What closes it |
|---|---|---|
| Demo video under 3 min, article 500+ words, Agent Toolkit proof visible | **Open.** The video was waiting on UI changes; once Ahmed approves this branch, the hero and counter are stable enough to record. The proof doc is now honest about Bedrock. The build log still lacks a screenshot of the skill in use | Record after U2 and U4 (below), or now if time is short. Article: human story first, then "the model is optional, the code owns the money" |
| Seeded demo, one click, no sign-up | **Mostly closed.** It already existed; U1 adds real numbers at first paint and a field that opens the counter with the visitor's words | U4 (guided 3-step judge path) finishes it |
| Pricing stated, and running cost per shop | **Open.** The landing page says "Free for good" for one shop; the beat-the-field plan says EGP 199 a month. These conflict | A decision by Ahmed, then one pricing row and a cost-per-shop table in README and the article (no code beyond copy) |
| Pilot evidence (2–3 shops, one week) | **Open.** Ahmed's job, not code. F2 makes onboarding a real shop faster: it starts with common requests already understood | Recruitment; then the shops' real counts go in the article |
| Test count and reliability notes | **Improved, not yet visible.** 157 tests, RLS on every table, role checks in every security-definer function, an offline queue, idempotent sends | A "Reliability" section in README with the test count and what is tested |
| One integration story (POS or WhatsApp capture) | **Open** | See builds 5 and 6 below; tell the story without building an ERP connector |
| Lean into the Arabic and multilingual moat | **Half closed.** F2 makes cross-script grouping work with Bedrock off; the hero shows it in the first 3 seconds | F4 (Arabic everywhere), and the title and tagline above |

F1 also closes a risk the scan didn't list. Our landing page claimed Bedrock grouped every new word while the live app couldn't call it. Standards §9 and the rules require claims to be true and shown working; a judge typing "كرواسون لوز" would have caught it.

## 3. What to build next, in priority order

The order follows the beat-the-field loop (Capture, then Money, then Action, then Proof), the 25% split of the scores, and what can be shown honestly by 15 Jan with Bedrock off. Production freezes from 15 Jan except for fixes. Every build goes on a feature branch, then through the gates, screenshots and preview, then Ahmed's yes.

### 1. The judge's path and a one-tap counter: U4, then U2 (Capture)

- **What:**
  - **U4:** a 3-step strip on the sample pages: be the customer, see it grouped, read the owner's week.
  - **U2:** the counter's frequent chips first, as big tap targets; the input as one bar with the mic inside; a result toast with Undo. The F1 grouping line moves into that toast.
  - For a new shop with no requests yet, the counter shows F2's starter items as chips, so it is never an empty form.
- **Why first:** this is "capture in 3 seconds" from the plan, and the core of the video. It is front end only, with low risk.
- **Needs:** no migration. Keep every send, queue and undo path in `Counter.tsx` as it is.
- **Risks:** regressions in the offline queue if the layout change touches state. Mitigation: the queue tests stay green, and the counter is checked offline at 360 px.
- **Size:** small (U4) plus medium (U2), about 3 days.

### 2. "Tell me when it's back": callback on restock (Action, Proof)

- **What:**
  1. On the counter, after a request is recorded, staff can tap "Customer wants a message when it's in" and type a phone number.
  2. When the owner marks the item stocked, the owner's week shows "3 customers asked to hear", each with a WhatsApp button (a `wa.me` link with a ready message in Arabic or English).
  3. The owner taps to send. The app records "told" and, later, shows "2 of 3 came back" if the owner ticks it.
- **Why:** this is the plan's demo moment: a lost sale turns into a recovered one, on screen. It extends the "Mark stocked" proof we already have, and no rival in the scan does it.
- **Needs:** a migration with a `callbacks` table (shop, item, phone, language, created, told). It needs RLS (owner and manager only) and a 30-day automatic expiry, done by the existing refresh pattern or on read; Gen 3 has no cron. The phone number is entered through the counter's server route, like requests. The sample café gets invented numbers only.
- **Risks:**
  - It stores customers' phone numbers, which is personal data. It needs a consent line on the counter, a short retention period and no export.
  - The WhatsApp side is a link the owner taps, not an API. That is free and safe for uptime, but not automatic.
  - Do **not** use the WhatsApp Business API (see section 4).
- **Size:** medium, about 3–4 days with tests.

### 3. Report v2, the Sunday report: U3 + F6 + F5 + F4's briefing (Money, Proof)

- **What:**
  - **U3:** the number first on a phone, one primary action, collapsed stock lines.
  - **F6:** "Customers are asking for cold brew again: out of stock again?" on a stocked item whose requests return, with Reorder.
  - **F5:** "Remind me every Sunday" as a calendar file, since there is no cron.
  - **F4, first part:** the briefing's three sentences in Arabic.
  - From the plan: "lost revenue with a range, not false precision". A low–high range from the margin options already on screen is a copy and maths change in `report.ts`.
- **Why:** this is the owner's half of the video, and the "weekly owner report" from the plan without any messaging service. The share card plus a `wa.me` link covers "on WhatsApp".
- **Needs:** front end, plus pure functions in `proof.ts` and `briefing.ts` with tests. No migration.
- **Risks:** U3 reshapes the page a judge spends longest on; keep the desktop layout as it is. The Arabic briefing needs a native read.
- **Size:** about 4–5 days in total; F5 and F6 are small.

### 4. Packaging, in parallel with 1–3 (Storytelling, Craft)

Most of this is not code, but it is half the score:

- The pricing decision and a running-cost table (per shop, per month, from the free-tier figures).
- A Reliability section with the test count.
- The Builder Center page, published under a clearly different title (section 1).
- The demo video, recorded once builds 1–3 are in. The plan's "voice log in Arabic" scene can use the existing speech input.
- The article.
- Fix list items still open: item 4 (black band in How it works on phones), item 5 (running costs, out of date in the build log), item 6 (the rate-limit IP hop mismatch) and item 7 (the sign-up currency guess).
- **Remove the brand names** listed in the build report (seed words, try-it default, landing marquee). It is cheap, and it removes a rules risk.

### 5. Reason tags at the counter (Capture, Money)

- **What:** one optional tap after recording: out of stock / we never sell it / too expensive / wrong size. The owner's week splits money by reason; "too expensive" becomes a pricing insight, not a stocking one.
- **Needs:** a migration with `asks.reason` (nullable, checked list) and a counter change (after U2). Report and CSV columns.
- **Risks:** every extra tap at a busy till costs capture. It must stay optional, and appear only after the request has landed.
- **Size:** small to medium.

### 6. The integration story, told cheaply (Usefulness)

- **What:** "Import your product list from a CSV" at shop setup, merged with F2's starter items. That gives one honest integration point (any POS can export a CSV), plus the existing CSV export out. In the article, describe the POS or inventory sync as the roadmap; don't build it.
- **Needs:** a client-side CSV parser, and the same RPC shape as `add_starter_items` (or a variant that also takes prices).
- **Risks:** messy CSVs. Accept two columns (name, price) and show a preview before saving.
- **Size:** small to medium.

### 7. F8 installable counter (Capture)

- **What:** a web app manifest and an icon, so the counter sits on the till phone like an app. No service worker.
- **Size:** small. It is low risk and helps the "zero friction" story. A Web Share Target ("share a WhatsApp message to the counter") needs research first; installability rules differ by browser, and it must not bring in a service worker.

### Only if Bedrock starts answering on the `amplify` account

Then build B2 (supplier message in the supplier's language) and B1 (offer this instead). B3's seeded themes can ship without Bedrock. F1's chip and line will switch to "on" by themselves: no code change, and the copy is already true in both states.

### My top 3

1. **U4 + U2**: the judge's path and the one-tap counter.
2. **Callback on restock**: lost sale to recovered sale, the demo moment.
3. **Report v2**: U3, F6, F5 and the Arabic briefing.

Packaging (4) runs alongside all three and is Ahmed's to steer.

## 4. What not to do next, and why

From the plan's "What NOT to build" list, plus what this codebase and the free tier rule out:

- **A full POS, inventory or ERP.** That is Nabira's and DecisionTwin's ground. It dilutes the one sentence we own (unmet demand at the counter) and could not be finished well by 15 Jan.
- **A generic AI chat assistant.** It is off the wedge, and it can't be shown with Bedrock refusing calls. If B5 is ever built, it should be the deterministic suggested questions only.
- **Forecasting models.** DecisionTwin does Monte Carlo with 133 tests; we would lose that comparison. Our "Rising" badge and measured before/after proof are enough, and they are honest.
- **A marketplace, or F11 neighbourhood demand.** It needs many shops and a privacy design. It goes in the article as roadmap.
- **The WhatsApp Business API or voice-note capture through WhatsApp.** It needs Meta business verification, a paid or metered API, a public webhook and message templates. That brings new cost, new failure modes and an uptime risk during judging. Use `wa.me` links that a person taps.
- **SMS, email or scheduled sends.** Gen 3 has no cron here, and SES or SNS adds setup and cost. Use the calendar-file reminder (F5) and the share card instead.
- **A service worker.** This was already decided against; a caching bug during judging could break the live app.
- **Photo or barcode capture of an empty shelf** (or B4 price from a photo) **before Bedrock works.** Textract and Rekognition are not offered in eu-north-1, and Bedrock is the only route.
- **A staff leaderboard.** It is cheap, but it ranks people by name inside a small shop, and it adds little for judges. Leave it until a pilot shop asks for it.
- **Anything that needs real shops to demo.** Pilot recruitment is Ahmed's; the code should make a pilot easy (F2, CSV import), not depend on one.
