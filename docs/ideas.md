# Ideas

**Status: not decided.** Nothing here is approved for building.

Last updated 2026-12-11.

## Leading candidate: Exit Day

When someone leaves a small business, show everything they can still open, ranked by damage, with the order to change it.

- **User:** owner of a restaurant, café, salon, clinic or shop with no IT staff
- **Category:** commercial potential
- **Opening line:** "A cook quits on Thursday. What can they still open?"
- **Source:** [research doc](https://claude.ai/artifact/1SgRMLgjMfEtExgjNRhamm) (2026-12-10), checked 2026-12-11
- **Owner's concern (2026-12-11):** may not be novel enough. Not yet decided.

### How it works

The owner records who knows what. Passwords and codes themselves are never stored.

| Thing | Who knows it | What it leads to |
|---|---|---|
| Wi-Fi password | All staff | Router login page |
| Router, still on its default password | Anyone on the Wi-Fi | Remote access settings |
| Camera recorder | Anyone who sets up remote access | Live video from anywhere |
| Alarm code | Ahmed, Sara, owner | The building at night |
| Delivery app account | Owner, but the recovery email is Ahmed's | Where payouts go |

When Ahmed quits, the owner sees:

1. What Ahmed can still open, including things nobody gave them (Wi-Fi → router → cameras)
2. What to change first: payout email, then alarm code, then router
3. Who else a change affects ("tell Sara the new alarm code")

The reverse view, "the owner is in hospital", shows what nobody else can open.

Keep the chain accurate: Wi-Fi alone only works near the building. Watching cameras from home needs the router step that turns on remote access.

### How novel it is

| Part | Already exists? |
|---|---|
| Offboarding checklist | Yes, widely |
| Removing shared passwords from a departing employee | Yes, password managers |
| Following chains of access | Yes: BloodHound for corporate networks; [lockout](https://github.com/RitikBhardwaj-programmer/lockout), [AccountMap](https://github.com/AccountMap/accountmap) and [Firebreak](https://github.com/daviewawesh9-coder/firebreak) for personal accounts |
| All of it for a small business with no IT staff, including alarm codes, keys and cameras | Not found in our searches |

Originality estimate: about 6/10 (the research doc said 8/10). Its strength is usefulness and story. Web search covers Devpost and GitHub only patchily.

Also close: [What Leaves With Them](https://dev.to/retailboxautomation_83/when-someone-quits-what-leaves-with-them-we-asked-a-graph-2jgh), a live hackathon project about the *knowledge* that leaves with an employee, not their access.

### Proposed twist: the judge is the ex-employee

"You're Ahmed. You quit an hour ago. What can you still get into?" The judge opens the Wi-Fi, then the router, then a simulated camera feed. Then they switch to the owner, change one thing, and the whole path goes dark.

### Proposed scope

- **Core:** sample restaurant with no sign-up, "Ahmed quits today", the chain shown visually, ordered list of changes
- **Next:** "owner is in hospital", building your own map, staff sign-in
- **Only if there's time:** AI interview to build the map, Arabic, questions from your own AI assistant (MCP)

## New candidate: Asked For

Log every "sorry, we don't have it" at the counter, and show the owner what those lost sales add up to.

- **User:** owner of a café, pharmacy or corner shop. Their sales system records only what was sold, never what customers asked for and didn't get
- **Category:** commercial potential
- **Opening line:** "Every 'sorry, we don't have it' is a sale that never shows up in your books."
- **Source:** Claude's suggestion, 2026-12-11
- **Owner's view (2026-12-11):** likes it. Competes with Exit Day for the commercial potential slot. Not yet decided.

### How it works

1. Staff scan a QR code at the counter. No login.
2. They tap or say what was asked for, in Arabic or English: "someone asked for oat milk".
3. AI groups different names for the same thing into one item ("oatly", "حليب شوفان", "oat milk").
4. Each week the owner sees: "You turned away 47 requests this week, about EGP 3,900. Stock these 3 first", plus a list to send the supplier.

### How novel it is

| Part | Already exists? |
|---|---|
| Tracking stock-outs in online shops | Yes: Shopify apps such as [SDT Out of Stock Tracker](https://apps.shopify.com/oos-tracker) record them automatically from stock levels |
| Measuring demand for out-of-stock items | Yes, online: [Pragma Back in Stock](https://apps.shopify.com/inventory-alerts-1) counts "notify me" sign-ups |
| Logging customer requests at a shop | Partly: [BikeShop Desk](https://apps.shopify.com/bikeshop-desk), for bike shops only |
| One-tap logging of walk-in requests, grouped by AI and turned into lost revenue | Not found in a first search |

Originality estimate: about 7/10, based on a first search only. Needs a deeper check of Devpost, GitHub and point-of-sale add-ons.

### Proposed twist: the judge is the customer

The judge asks for three things the sample café doesn't have. Then they switch to the owner's view and see their requests already grouped and ranked by lost revenue.

### Business angle

Free for one shop, paid for chains. Later, anonymised demand by neighbourhood could be sold to distributors ("200 requests for oat milk in Maadi this month").

### AWS

Amplify Data with row level security per shop, Amazon Bedrock to group items, and a scheduled function for the weekly report. Check which Bedrock models are available in `eu-north-1` before committing.

### Proposed scope

- **Core:** sample café with no sign-up, counter logging, AI grouping, weekly lost-sales report
- **Next:** owner sign-up with their own shop, supplier order list
- **Only if there's time:** voice logging, demand by neighbourhood across shops

## Other candidates from the research doc

| Rank | Idea | Summary | Main weakness |
|---|---|---|---|
| 2 | Open Kitchen | Table QR code shows add-only photo logs of oil changes, fridge temperatures and cleaning | Photos can still be staged |
| 3 | Leak Drill | Tests your own Amplify Gen 3 app for data leaking between users | Same mechanism exists for Supabase |
| 4 | Old Price Pass | Regulars keep the old price for a few weeks after a price rise | Easy to copy |
| 5 | One Price Everywhere, Egypt | Finds price mismatches across a restaurant's channels | The core idea already exists elsewhere |

## Earlier candidates, set aside

| Idea | Why |
|---|---|
| ProofPin (artwork approval for print shops) | Felt off to the owner; proofing tools exist |
| ShiftBaton (shift handover) | Looks like another task list |
| ReadRelay (read-aloud handouts) | Hard to build and to prove useful |
| Blind Reveal, DoseGuard, Sealed, QuoteLock, FoundIt, Who's Got It | Not unique enough |
| Vault Heist (database hacking game) | Similar security training exists (flAWS, PortSwigger Web Security Academy) |
| Paper Twin, Rule Breaker | Hard to make reliable; not taken up |
| Turned Away (why people were sent home from a counter) | No match found, but empty until people contribute |
| Explain-it-back checker | Exists: [Say It Back](https://github.com/badma025/SayItBack), [ibirAi](https://www.ibirai.com/en) |
| Mystery beep identifier | Close tools exist: [Why Is It Beeping?](https://bentreder.com/android-apps/why-is-it-beeping/), [WhichBeep](https://whichbeep.com/) |
| Message misreading preview | Close: [WIT](https://www.producthunt.com/p/wit-will-it-travel/wit-2) |
| Missing furniture screw swap | Makers already send spares; needs many users |
| LifeOS (owner's existing project) | Eligible only if never published; not reviewed |

## Landscape on 2026-12-11

From [the snapshot of 51 entries](reference/existing-projects-2026-12-11.md). The [2026-12-09 snapshot](reference/existing-projects.md) had 27.

| Category | Dec 9 | Dec 11 |
|---|---|---|
| Social good | 5 | 12 |
| Workplace efficiency | 7 | 10 |
| Daily life enhancement | 3 | 6 |
| Commercial potential | 2 | 4 |
| Personal expression | 1 | 2 |
| No single category | 9 | 17 |

Commercial potential: Menu Margin Lab, Minassa Smart, SevaConnect, Sticker Studio.

| Our idea | Closest entry | Overlap |
|---|---|---|
| Exit Day | Unwritten (captures an expert's knowledge before they leave) | Low |
| Open Kitchen, Leak Drill, Old Price Pass | None close | Low |
| Turned Away | Paper Trail (explains benefits letters) | Low |

Strongest-looking entries, judged by description only: TankerRate, Five Amps, Need to Know, CareRadius, Equb. Each names one particular user with one particular problem. Broad "AI platform" pitches are weaker.
