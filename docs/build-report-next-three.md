# Build report: the next three

Branch `feat/u4-u2-callback-report-v2`, cut from `feat/f1-f2-f3-u1` at `d4b842c`. Four local commits. Nothing was pushed, nothing was deployed, no pull request was opened, and no video was recorded.

| Commit | What |
|---|---|
| `5952bb4` | Build 1: the judge's 3-step path and a one-tap counter (U4, U2) |
| `c146e87` | Build 2: tell me when it's back (callback on restock) |
| `fc2de4b` | Build 3: report v2 (U3, F6, F5, F4 first part, lost revenue as a range) |
| packaging commit (after `fc2de4b`) | Brand names out, README Reliability section, fix list items 4 to 7 |

## Gates

Run on the final commit, plain environment:

| Gate | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm run lint` | pass, no warnings |
| `npm test` | 182 of 182 pass (157 before this run) |
| `npm run build` | pass |

## Build 1: 3-step path and one-tap counter (U4, U2)

No migration.

- **3-step strip** on the sample counter and the sample owner's week: Be the customer, See it grouped, Read the owner's week. Each step ticks itself when it happens (a request sent, the grouping shown, the week opened). Kept in the browser only (`src/lib/demo-path.ts`, `src/components/demo/`).
- **Chips first.** The counter now opens on big tap targets: the shop's most asked items with their count for the week. A tap sends the request and bumps the count. A new shop with no requests yet sees its starter items (F2) as chips instead, without counts.
- **One input bar** with the microphone inside it and Record at the end.
- **Result toast** at the bottom with Undo and Log another. The F1 grouping line ("Matched a word heard before") moved into the toast. The toast hides after 6 seconds, but stays while a finger or keyboard is on it, while the undo note shows, or while the callback form is open.
- Every send, offline queue and undo path in `Counter.tsx` is unchanged.
- **Checked offline at 360 px:** a request made offline shows "1 request waiting to send", then sends once when the connection is back. The page does not scroll sideways (document width 360).

## Build 2: callback on restock

Migration `migrations/20261223100000_callbacks.sql` (new, nothing applied was edited).

- **Counter:** after a request, "Customer wants a message when it's in". Opens a short form: consent line read to the customer, phone number, message language (Arabic or English). The phone goes through the counter's server route `POST /api/callbacks`, never straight from the browser to the database. Remove is there if it was a mistake.
- **Owner's week:** each item shows "3 customers asked to hear" with a WhatsApp button per customer. The button is a plain `wa.me` link with the message filled in, in the customer's language. Tapping it records the date told. A "Came back" tick per customer gives "2 of 3 came back". No WhatsApp Business API, no sending from our side, no SMS, email or scheduled sends.
- **Personal data:** phone numbers are masked on screen (`+201 ··· 4567`), never exported (not in the CSV), only owners and managers can read them, and they are deleted after 30 days (on read, by `shop_callbacks()`, and by the sample café refresh). Staff cannot read them back.
- **Sample café:** invented numbers only. Visitors trying the sample counter get a made-up number kept in their own browser; nothing is written to the database.
- **The table:** `callbacks`, one per request (`ask_id` unique), phone digits only with country code, RLS on, browser clients can only select and delete; writes go through the service role in the route or the `set_callback()` function.

## Build 3: report v2

No migration.

- **U3, number first on a phone:** at 720 px and below, the week opens on one figure (lost this week) with the change, the range, the main finding, and one primary action: Send supplier list. Everything else sits under More (counter link, share, export). Stock lines are collapsed to the item and count; tap to open. Desktop is unchanged.
- **Lost revenue as a range:** "About EGP 1,850 to 3,700 lost profit at a 25 to 50% margin", rounded (`profitRange`, `roughly` in `src/lib/report.ts`).
- **F6, asking again:** when an item marked stocked is asked for 3 or more times in the last 7 days, at least 3 days after it was stocked, the week says "Customers are asking for sparkling water again: 3 times since Thu 17 Dec. Out of stock again?" with a Reorder button that opens the supplier list with that item first (`backInDemand` in `src/lib/proof.ts`).
- **F5, Sunday reminder:** "Remind me every Sunday" downloads a calendar file: weekly on Sunday at 9:00, with a link back to the week. A file, not a scheduled send.
- **F4 first part, Arabic briefing:** the written briefing uses the Arabic item name where one exists, proper Arabic dual and plural forms for weeks, and a rewritten quiet-week sentence. **Needs a native read** (see below).

## Packaging

- **Brand names out:** seed words and sample requests now say "oat milk latte" and "phone cable"; the landing page uses "halib shofan" (Franco-Arabic for oat milk), "paracétamol" and "cargador de móvil". The try-it default is "halib shofan". The sample café's known words were updated by the Build 2 migration, keeping their order.
- **README:** new Reliability section with the test count and what is and is not tested.
- **Fix list 4:** the black band in How it works on phones is gone; the section is 471 px shorter at 360 px.
- **Fix list 5:** running costs in `docs/build-log.md` rewritten as a table. The billed amount was not checked; read it in AWS Settings > Billing.
- **Fix list 6:** the rate-limit address now has its own tests (`src/lib/client-ip.test.ts`); closed in the build log.
- **Fix list 7:** sign-up guesses the currency from the phone's time zone first, then the browser language, and says which: "We guessed EGP from your phone's time zone. Change it if that's wrong."

## Screenshots

In `docs/screenshots-next-three/`. Taken on a local stand-in (local Postgres, PostgREST and the built app), not on Amplify.

| File | Shows |
|---|---|
| `counter-360.png`, `counter-1440.png` | Counter with the 3-step strip and chips |
| `counter-toast-360.png`, `counter-toast-1440.png` | After one tap: toast with grouping line, callback offer, Undo |
| `b1-counter-360-offline.png`, `b1-counter-360-back-online.png` | Offline queue, then sent |
| `callback-counter-demo-form-*.png` | Callback form on the sample café (made-up number) |
| `callback-counter-real-form-360.png`, `callback-counter-real-saved-360.png` | Callback form on a real shop: consent, phone, language, saved |
| `callback-week-waiting-*.png` | Owner's week: "3 customers want a message" on an item not yet stocked |
| `callback-week-told-*.png` | WhatsApp buttons, told dates, "2 of 3 came back" |
| `callback-week-stocked-360.png` | After marking stocked |
| `week-v2-360.png`, `week-v2-1440.png`, `week-v2-360-arabic.png` | Report v2: number first on a phone, desktop unchanged |
| `week-v2-more-360.png`, `week-v2-stock-360.png` | More menu, collapsed stock lines |
| `week-v2-back-*.png` | F6 "asking again" alert, English and Arabic |
| `week-v2-reorder-360.png` | Reorder opens the supplier list with the item first |
| `how-before-1.png`, `how-after-1.png` | How it works at 360 px, before and after the band fix |
| `remind-me-every-sunday.ics` | The calendar file as downloaded |

**Local test data in some shots:** the F6 screenshots use a "Sparkling water" item and a `test-cafe` shop that exist only in the local database. They are not in any migration. The sample café figures in those shots include those extra requests.

## For Ahmed to review

1. **The migration** `20261223100000_callbacks.sql`: the new table and its policies, `shop_callbacks()`, `set_callback()`, a redefinition of `refresh_demo_shop()` (same body as before plus callbacks), the sample café's callback seed, and the brand word changes to seed requests and known words.
2. **After applying it, reload the API schema.** Locally the new table returned PGRST205 until the schema cache was reloaded. Check the deployed Data API picks it up.
3. **Arabic needs a native read:** the briefing sentences, the WhatsApp message, and every new Arabic UI string (callback form, owner's list, hero, More menu, reminder, F6 alert).
4. **Phone rules** (`cleanPhone` in `src/lib/callback.ts`): a local number gets the country code from the shop's currency (EGP +20, SAR +966, AED +971 and 14 others). Shops in a currency without a default, EUR among them, must type the country code.
5. **F6 has no sample café data.** It shows only when an item marked stocked is asked for again. Seeding it on the sample café needs a new migration; say if you want it.
6. **Client address header on Amplify** for the rate limit: the code and tests assume the platform's header; confirm on a preview.
7. Pre-existing and not touched: the "estimated by AI" note on the sample week, and the uncommitted files that were already there (`docs/build-plan-after-first-three.md`, `docs/demo-video-*.md`, `200`).

## Not verified

- Anything against the real Amplify backend: the migration is not applied anywhere, and the callback route ran only against the local stand-in.
- A signed-in owner on a real shop using the WhatsApp, told and came back controls in the browser. The database side of each was checked by role (owner, manager, staff, stranger, signed out) in SQL; the screens were checked on the sample café.
- WhatsApp actually opening from a phone, and the message arriving.
- Importing the calendar file on iPhone and Android. The file was checked as valid text; how iOS Safari handles a downloaded calendar file was not tested.

## What's next

- **Demo video:** can be recorded once this branch is on a preview. Suggested path: the 3 steps on the sample café, one tap at the counter, a callback, then the week on a phone.
- **Packaging:** the pricing line still conflicts ("Free for good" against EGP 199 a month); decide before the article. The article and the Builder Center page text come after the video.
