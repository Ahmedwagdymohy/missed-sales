# AWS Agent Toolkit Proof

Missed Sales was built using the **AWS Agent Toolkit** (`aws-amplify` and `amazon-bedrock` skills) to deliver a production-ready, zero-idle-cost commercial SaaS on **AWS Amplify Gen 3** and **Amazon Bedrock**.

## 1. Skills & Architecture Overview

| Layer | AWS Agent Toolkit Skill | Implementation in Missed Sales |
|---|---|---|
| **Managed Postgres & RLS** | `aws-amplify` | `migrations/20261211100000_create_shops_items_asks.sql`, `migrations/20261211100100_demo_cafe_nour.sql`, `migrations/20261212090000_asks_client_key.sql` |
| **Data API & Auth** | `aws-amplify` | `amplify.jsonc` (`emailAndPassword: { enabled: true }`), `@aws-amplifygen3/auth-js`, `@aws-amplifygen3/db-js`, `@aws-amplifygen3/postgrest-js` |
| **Multilingual AI Grouping** | `amazon-bedrock` | `src/lib/server/ai.ts` (Bedrock Converse API, `amazon.nova-lite-v1:0`, temperature `0`) + `src/lib/server/group.ts` |
| **Deployment** | `aws-amplify` | `aws amplifygen3 deploy` using `@aws-amplifygen3/adapter-nextjs` |

## 2. Amplify Gen 3 Backend (Postgres, RLS, Data API, Auth)

- **Schema & Row Level Security**: Defined in `migrations/` with three core tables (`shops`, `items`, `asks`). RLS policies ensure shop owners can only read and update their own shops and items, while the sample café (`is_demo = true`) is publicly readable for instant evaluation on `/` and `/demo`.
- **Unauthenticated Counter Writes**: Staff at the till use `/c/<code>` without logging in. `POST /api/asks` validates input, rate-limits by IP (`src/lib/server/client-ip.ts`), and writes via the server's service-role client (`src/lib/server/admin.ts`).
- **Owner Auth & Data API**: Owners sign up with email and password (`amplify.jsonc`) and query their weekly report directly in the browser through the Amplify Data API (`src/lib/backend.ts`).

## 3. Amazon Bedrock Converse + Word-Memory Caching

**Status on the live app (checked 25 Dec 2026):** the Bedrock integration is wired and configured, but every call is currently refused ("Operation not allowed" for Nova Lite in eu-north-1). The app does not hide this: the counter says how each request was grouped, and the sample café's owner page shows "AI grouping: on / off" from `GET /api/status`, which reports whether Bedrock answered the last call. Until Bedrock answers, grouping runs on tiers 1 and 3 below, plus owner merges.

In `src/lib/server/group.ts`, every counter request goes through a 3-tier pipeline:

1. **Per-shop Word-Memory Cache (Free & Instant)**: Text in any script is normalized (`src/lib/normalize.ts`, folding Arabic letter variants and diacritics) and checked against `items.known_words`. New shops can start with a hand-written multilingual list of common requests for their kind (`src/lib/starter-items.ts`), so this tier crosses scripts from day one without AI.
2. **Amazon Bedrock Converse API (`amazon.nova-lite-v1:0`), when it answers**: Unseen phrases are sent via `ConverseCommand` (`src/lib/server/ai.ts`, temperature `0`, strict JSON schema) wired by `aws amplifygen3 integration connect bedrock` (`BEDROCK_REGION` and `BEDROCK_MODEL_ID`). Bedrock either maps the phrase to an existing item ID or creates a new bilingual item (`name_en`, `name_ar`, and an estimated unit price).
3. **Deterministic Fuzzy Fallback**: When AI is not configured or Bedrock does not answer (as on the live app today), `group.ts` falls back to normalized fuzzy matching. Anything still split can be joined by the owner with "Merge…" (`merge_items` in `migrations/20261222100000_merge_and_starter_items.sql`).

Every newly recognized phrase is appended to `items.known_words`, so Bedrock is only called once per unique phrasing.

## 4. $0/mo Free-Tier Architecture

- **Zero always-on compute**: Next.js App Router deployed via `@aws-amplifygen3/adapter-nextjs` with browser-direct Amplify Data API reads.
- **Managed Postgres & Auth**: Provisioned on Amplify Gen 3's free tier.
- **Bounded AI spend**: Word-memory caching (`known_words`) + `amazon.nova-lite-v1:0` keeps steady-state Bedrock token usage near zero.
## 5. Installed skill and production deployment

Read from the build machine on 25 Dec 2026:

```text
~/.claude/skills/aws-amplify/SKILL.md        name: aws-amplify, version: 3
installed 2026-12-09 22:13, 100 files        aws-cli/2.43.2
```

Production deployment with `aws amplifygen3 deploy --env production`, the same day:

```text
DeploymentID 1zk378bsrg created in Environment production!
  Migrations applied in 24s (3 applied, 3 skipped)
  Built in 18s
  Deployed in 8.0s
Backend READY on branch production
https://missed-sales.amplify.app answers 200
```

What each part of the skill was used for, by date: [build-log.md](build-log.md).
