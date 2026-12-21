# Spec: Missed Sales

Decided 2026-12-11. Built from the "Asked For" idea in [ideas.md](ideas.md).

## One line

Every "sorry, we don't have it" at the counter is a sale that never reaches the books. Missed Sales
records them in one tap and tells the owner what they add up to and what to stock first.

## User

- **Owner** of one café, pharmacy or corner shop, starting in Egypt (prices in EGP, staff speak Arabic
  and English). Looks once a week, on a phone or laptop.
- **Counter staff**: no account, no training. A QR code at the till opens the shop's counter page.

## Problem

The till records what was sold, never what customers asked for and didn't get. The owner restocks by
memory and supplier pressure, so the same request is turned away for weeks.

## Core flow (the demo story)

1. A judge opens the site, presses **Be the customer**, and lands on the counter page of the sample
   shop, *Café Nour, Maadi* (invented).
2. They ask for things the café doesn't have, by typing or speaking, in Arabic or English
   ("oatly", "حليب شوفان", "oat milk").
3. Each request is grouped at once: the page says what it was grouped with and how many times it was
   asked for this week.
4. They switch to **the owner's week**: their requests are already there, merged with the week's
   others, ranked by lost revenue, with "stock these 3 first" and a supplier list to send.

## Screens

| Route | Who | One question it answers |
|---|---|---|
| `/` | Visitor, judge | What is this, and how do I try it? |
| `/c/[code]` | Counter staff | Did my "we don't have it" get recorded? |
| `/demo` | Visitor | What did the sample café turn away this week, and what should it stock first? |
| `/shops/[id]` | Owner, signed in | Same, for their own shop |
| `/login`, `/signup`, `/shops/new` | Owner | Get in, make a shop, print its counter QR code |

## How grouping works

Cheapest first, so most requests never reach the model:

1. **Known word.** The text, normalised (case, Arabic letter forms, diacritics, spaces), matches a word
   already grouped under an item: no AI call.
2. **AI.** Amazon Bedrock is asked whether the text is one of the shop's existing items (in any
   language or spelling) or a new one, and for a new one, an English and Arabic name and a typical
   price in the shop's currency. Its answer is validated before use.
3. **Fallback.** If Bedrock is unavailable, a fuzzy match against the shop's items; otherwise a new
   item named from the text, with no price.

Every grouping is saved as a known word, so each spelling costs at most one AI call ever.

## Money

Lost revenue = asks × the item's price. The owner can set a price; until then the AI estimate is used
and shown as "est.". Items with no price are counted but not priced, and the report says so.

## Data (Amplify Gen 3 Postgres, RLS on every table)

- `shops`: owner, name, kind, area, currency, counter code, `is_demo`
- `items`: shop, English and Arabic names, price, price source (owner or estimate), known words
- `asks`: shop, item, the words as said, how it was entered (typed, voice, repeat tap), time, visitor tag

Owners read and write only their own shops. Anyone can read the demo shop. Counter writes go through
a server route that checks the counter code, limits length and rate, and writes with the server role.

## Out of scope for the first release

Scheduled weekly email (Gen 3 has no cron), demand across shops by neighbourhood, staff accounts,
point-of-sale integration, payments.

## Done means

Every item in [requirements-checklist.md](requirements-checklist.md), plus the "done" list in
[standards.md](standards.md) §7 for each screen.
