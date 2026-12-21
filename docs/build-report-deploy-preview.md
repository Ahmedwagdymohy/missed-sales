# Build report: deploy `feat/u4-u2-callback-report-v2` as a preview

Date: 2026-12-21. Result: **not deployed. Blocked on the machine's AWS setup.** Nothing in AWS was touched: no preview, no production, no database, no migration.

## Preview URL

None new. The old preview from 11 Dec, https://preview-u2ip--missed-sales.amplify.app, still returns 200, and so does https://missed-sales.amplify.app. Both still serve the older build, not this branch.

## What was checked

- Branch: `feat/u4-u2-callback-report-v2` (checked with `git branch --show-current`).
- **The AWS CLI is not installed on this MacBook.** `aws` is not on the PATH, and there is no copy in `/usr/local/aws-cli`, `~/aws-cli`, `~/.local` or Homebrew. So the problem is bigger than the missing `aws amplifygen3` extension the build log mentions: the CLI itself is missing.
- **The `amplify` profile is missing.** `~/.aws/config` and `~/.aws/credentials` hold only `default`, `mfa`, `root-acc` and `root-acc-mfa`, all set to `us-east-2`. No profile points at the Amplify project in eu-north-1. No credential values were read, copied or stored.
- The repo doesn't say where the working setup lives. `docs/build-log.md` (11 Dec) records the switch to the `amplify` profile and `aws amplifygen3 deploy`, but not where that profile came from. This MacBook has no CLI, so the 11 Dec deploy most likely ran from another machine or shell. There are no saved agent notes for this project either.
- The repo still links to the project: `amplify.local.json` (git-ignored) names the project `missed-sales-2d980d`, and `amplify.jsonc` holds the build settings (`npm ci`, `@aws-amplifygen3/adapter-nextjs`, output `.amplify`). The tool did not write any deploy config, so there is nothing extra to commit.

## Migration and schema reload

**Not applied.** Two things are still unknown and need a working sign-in to answer:

1. **Does the preview environment have its own database, or does it share production's?** `amplify.jsonc` declares only `env.production`. The repo can't tell whether `preview` gets a separate database. Under the brief, if they share one, the callbacks migration must not be applied. Stop and report.
2. **Which migrations the preview database already has.** The 11 Dec deploy applied 3. This branch has 6 (`…22100000_merge_and_starter_items.sql` and `…23100000_callbacks.sql` are new since then; `…14100000_team_stock_undo.sql` may be too). The first deploy applied migrations itself, so `aws amplifygen3 deploy` will probably apply every pending migration, callbacks included, as part of the deploy. The build log says `migration apply` reloads the PostgREST schema itself. So answer question 1 **before** deploying, not after.

## Verify

Not run. There is no new preview to check: sample café, counter tap, callback form and the owner's week at 360 px are all still to do.

## What Ahmed needs to do

1. **Install the AWS CLI v2** on this Mac (the official macOS installer, or `brew install awscli`), then add the Amplify Gen 3 commands (`aws amplifygen3`). Check with `aws amplifygen3 help`.
2. **Sign in to the project that holds `missed-sales-2d980d`** (the one the old `amplify` profile pointed at, eu-north-1) and save it as profile `amplify`. For example: `aws configure sso --profile amplify` or `aws login --profile amplify`, depending on how that project signs in, then set `region = eu-north-1`. This is a browser step only Ahmed can do.
3. Confirm with `aws sts get-caller-identity --profile amplify` and `aws freetier get-account-plan-state --profile amplify` (should still say `FREE`).
4. Tell the agent it can continue. The next run will:
   - find out whether `preview` has its own database. If it shares production's, stop and report.
   - list the migrations already applied on the preview database.
   - run `aws amplifygen3 deploy --profile amplify` (preview, the default environment), with no production flag.
   - if the callbacks migration wasn't applied by the deploy, apply it to the preview database only, then run `notify pgrst, 'reload schema'`, and check that `/rest/callbacks` doesn't return PGRST205.
   - check the four points above and fill in this report.

## Still open (unchanged, out of scope here)

- Bedrock is not connected (non-AI fallback for grouping and the briefing).
- Which client-address header Amplify Hosting sends (for rate limits): check on the new preview.
- Pricing-line conflict and demo video.
