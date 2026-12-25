# Missed Sales

Your till records what you sold. Missed Sales records what customers asked for and didn't get.

Staff at a café, pharmacy or corner-shop counter type every "sorry, we don't have it" on a phone in any language, or say it in one of eight. The requests are grouped into items ("almond croissant", "كرواسون لوز" and "croissant amande" become one item): first by words the shop has heard before, including a starter list of common requests in English, Arabic, Franco-Arabic, French and Spanish, then by close spelling, and, when AI grouping is on, by Amazon Bedrock. Whatever is left over, the owner can merge. Each week the owner sees what those requests cost in lost sales and what to stock first, with a supplier list ready to send on WhatsApp.

Built for the AWS "Amplify your Ideas" competition, category **Commercial potential**.

- Live app: https://missed-sales.amplify.app
- Article: [Missed Sales on AWS Builder Center](https://builder.aws.com/project/3Nm2mD1gLMi6zfvVGtqzUs0gg2L/missed-sales)
- AWS Agent Toolkit proof: [docs/agent-toolkit-proof.md](docs/agent-toolkit-proof.md)

**AI grouping is off on the live app today (checked 2026-12-25).** The Amazon Bedrock step is built and connected, but the AWS account's Bedrock quota is zero, so calls are refused. The app says so on screen and groups with remembered words, close spelling and owner merges instead.

## Try it without an account

| Page | What it does |
|---|---|
| `/` | Landing page. Type what a customer asked for and see it matched to the sample café's items |
| `/c/cafe-nour` | The counter page of the sample café. Record a few requests |
| `/demo` | The owner's week for the sample café, including your requests |
| `/signup` | Set up your own shop, then print its counter QR code |

## How it works

1. **The counter** (`/c/<code>`) needs no login. Each shop has a random counter code in its QR link. Requests go to `POST /api/asks`, which validates the input, rate-limits by IP and writes with the server's service-role client.
2. **Grouping** (`src/lib/server/group.ts`) tries, in order:
   - a word this shop has heard before (free, instant). A new shop can start with a hand-written list of common requests for its kind (`src/lib/starter-items.ts`), so words in several languages and scripts group from the first day with no AI;
   - when AI grouping is on, Amazon Bedrock (Converse API, temperature 0), which answers with strict JSON: either an existing item id or a new item with an English name (and an Arabic name where the shop uses Arabic) and a typical price. The answer is validated before anything is saved;
   - a fuzzy match, when AI grouping is off or Bedrock does not answer.

   Each new word is remembered, so Bedrock sees it only once. The counter says which of these grouped each request, and the sample café's owner page shows whether AI grouping is on (`GET /api/status`). When it is off, a new word becomes a new item, and the owner can merge two items that are the same ("Merge…" on a stock line).
3. **The owner's week** (`/shops/<id>`) is read in the browser through the Amplify Data API. Row level security means owners only see their own shops. Lost money = asks × price. AI-estimated prices are marked "est." until the owner sets their own.

Stack: Next.js 16 (App Router, React 19), AWS Amplify Gen 3 (managed Postgres, Data API, email and password auth), Amazon Bedrock. Text in any script is normalised before matching (`src/lib/normalize.ts`); Arabic, for example, has its letter variants and diacritics folded.

## Run it from a fresh clone

You need:

- Node 22 or newer;
- Docker, running;
- the AWS CLI with the Amplify Gen 3 commands (`aws amplifygen3`).

```bash
git clone <this repo> missed-sales
cd missed-sales
npm ci
aws amplifygen3 local run
```

`local run` starts a local backend in Docker on port 3001. It applies the migrations in `migrations/` (tables, row level security, the sample café) and then starts the Next.js dev server on <http://localhost:3000> with `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` set.

Without AI configured, grouping uses known words and fuzzy matching. To use Bedrock locally, give the server AWS credentials that can call Bedrock, and set:

```bash
export AWS_REGION=eu-north-1
export AI_MODEL_ID=<a Bedrock model or inference profile id available in your Region>
```

When deployed, `aws amplifygen3 integration connect bedrock` provides `BEDROCK_REGION` and `BEDROCK_MODEL_ID` instead.

### Checks

```bash
npm test          # matching, normalisation and the weekly report
npm run typecheck
npm run lint
npm run build
```

## Reliability

182 automated tests, all passing, run with `npm test` (Node's built-in test runner, no network, no database). What they cover:

- Matching and grouping: how "oat milk", "halib shofan" and a typo land on the same item; merging and unmerging items.
- The offline queue at the counter: a request saved on the phone sends once, in order, and is never counted twice when the connection comes back.
- The owner's week: counts, trends, lost revenue as a range, the written briefing in English and Arabic, and the "asking for it again" alert.
- Proof that stocking worked: before and after counts once an item is marked stocked.
- Callbacks on restock: phone number cleaning, masking, the WhatsApp message, and the 30-day expiry.
- Small pieces that break quietly: currency guess, number and date formats, the Sunday calendar reminder file, the client address used for rate limits, Arabic plural forms.

What the tests do not cover, and how it is checked instead:

- Access rules live in the database. Every table has row level security; staff, managers, owners and strangers were checked by hand against a local Postgres before each new migration.
- Screens are checked by eye in a browser at phone width (360 px) and desktop width (1440 px), in English and Arabic.

## Deploy

```bash
aws amplifygen3 deploy            # preview (the default environment)
```

The build settings live in the `deploy` block of `amplify.jsonc`.

## What it costs to run

The app is built for Amplify's free Basic plan: hosting, Postgres and sign-in. Preview and production together used 4.02 BCU-hours of database compute from 1 to 25 December 2026. Bedrock has cost nothing, because no call has been accepted. WhatsApp messages and Sunday reminders use a link and a calendar file, not a paid API.

On the free plan, Amplify pauses a backend that nobody has used for 7 days. `aws amplifygen3 backend resume` brings it back.

## Project layout

```
migrations/                 SQL: tables, grants, RLS policies, sample café
src/app/                    pages and the /api/asks route
src/components/counter/     the counter page and voice input
src/components/report/      the owner's week: stock list, chart, supplier list
src/components/landing/     the landing page
src/lib/                    matching, normalisation, report maths (with tests)
src/lib/server/             service-role client, Bedrock call, grouping
docs/                       spec, standards, build log, AWS Agent Toolkit proof
```

## Credits

The landing page uses one photograph from Wikimedia Commons, “Shop at khan el khalili” by Magoopic (CC BY-SA 4.0). It is credited in the page footer and in `public/pictures/credits.json`.

The sample café (Café Nour, Cairo, priced in EGP), its items and its requests are invented.

## License

[MIT](LICENSE). The photograph keeps its own Creative Commons licence.
