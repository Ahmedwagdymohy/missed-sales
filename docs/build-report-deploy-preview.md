# Build report: deploy `feat/u4-u2-callback-report-v2` as a preview

Date: 2026-12-21 (second attempt). Result: **not deployed. Blocked on two things only Ahmed can provide.** Nothing in AWS was touched: no preview, no production, no database, no migration, no sign-in.

## Correction to the first attempt

The first attempt said the AWS CLI was not installed. **That was wrong.** It ran in a plain shell with a minimal PATH. In a login shell (`zsh -l`) the CLI is there: `/usr/local/bin/aws`, `aws-cli/2.34.27`. The two blockers below are real.

## Preview URL

None new. https://preview-u2ip--missed-sales.amplify.app (from 11 Dec) and https://missed-sales.amplify.app both return 200, and both still serve the older build (`/demo` has no callback form).

## What is still blocked

1. **The `aws amplifygen3` extension is not installed.** `aws amplifygen3 help` gives `Found invalid choice 'amplifygen3'`. The repo doesn't say how it is installed. It isn't in the project's npm packages (`node_modules/@aws-amplifygen3/` has only `auth-js`, `backend-client-js`, `db-js` and `postgrest-js`, none with a CLI), and public docs don't mention it (it is pre-release). The `aws-amplify` agent skill that the build log says was loaded from `~/.claude/skills/aws-amplify` on 9 Dec **is no longer on this Mac**. That skill came with the Gen 3 toolchain, and it is what tells the agent how to set up the extension. The AWS documentation tools (`aws___search_documentation`) that CLAUDE.md points to aren't connected in this session either.
2. **The `amplify` profile is missing.** `aws configure list-profiles` lists only `default`, `mfa`, `root-acc` and `root-acc-mfa`, all in `us-east-2`. Creating the profile needs a browser sign-in to the project that holds `missed-sales-2d980d`. The agent didn't do this, per the brief. No credential values were read or copied.

Without the profile, the agent can't even read whether `preview` has its own database. So it never got to the stop-or-go check below.

## Migration and schema reload

**Not applied.** Still unknown:

1. **Does `preview` have its own database, or share production's?** `amplify.jsonc` declares only `env.production`. If they share one, the callbacks migration must not be applied: stop and report.
2. **Which migrations the preview database has.** The 11 Dec deploy applied 3. This branch has 6. The new ones are `20261222100000_merge_and_starter_items.sql` and `20261223100000_callbacks.sql`, and possibly `20261214100000_team_stock_undo.sql`. The deploy probably applies pending migrations itself, so check question 1 **before** deploying.

## Verify

Not run: there is no new preview. Still to check: the URL returns 200, the sample café loads, a counter tap records, the callback form submits, and the owner's week loads (at 360 px and on desktop).

## What Ahmed needs to do

1. **Reinstall the `aws-amplify` skill and the `aws amplifygen3` extension** from wherever you got them on 9–11 Dec (the Gen 3 preview/hackathon onboarding material). Put the skill back at `~/.claude/skills/aws-amplify`. Check with `aws amplifygen3 help` in a terminal.
2. **Sign in and create the `amplify` profile** for the project that holds `missed-sales-2d980d`, in eu-north-1. For example, `aws login --profile amplify` (this CLI version has `aws login`) or `aws configure sso --profile amplify`, whichever that project uses. Then make sure `~/.aws/config` has `region = eu-north-1` under `[profile amplify]`.
3. Check:
   ```
   aws sts get-caller-identity --profile amplify
   aws freetier get-account-plan-state --profile amplify   # expect FREE
   ```
4. Tell the agent to continue. The next run will:
   - find out whether `preview` has its own database. If it shares production's, stop and report.
   - list the migrations already applied on the preview database.
   - run `aws amplifygen3 deploy --profile amplify` (preview, the default environment), with no production flag.
   - if the deploy didn't apply the callbacks migration, apply it to the preview database only, run `notify pgrst, 'reload schema'`, and check that `/rest/callbacks` doesn't return PGRST205.
   - check the five points above and fill in this report.

## Deploy config

The agent wrote nothing. `amplify.jsonc` is unchanged, and `amplify.local.json` (git-ignored) still names `missed-sales-2d980d`.

## Still open (out of scope here)

- Bedrock is not connected (grouping and the briefing use the non-AI fallback).
- Which client-address header Amplify Hosting sends (for rate limits): check on the new preview.
- Pricing-line conflict and demo video.
- A stray untracked file `200` (13 bytes, 12 Dec) is in the repo root. The agent left it alone.
