# Enhancement backlog

Worked top to bottom by the enhancement loop (see "Loop protocol" below). One item per iteration. Tick an item only when it is built, reviewed by a goldfish, checked at 360 px and 1440 px, and committed.

Owner's direction (2026-12-11): focus on the product, not deployment. The landing page needs much more motion and effect. The product must not read as Egypt-only: it is for any counter, in any language and currency.

## Backlog

- [x] **1. Global positioning.** Copy, examples and FAQ speak to shops anywhere, in any language (Arabic, English, Spanish, French, Hindi, Turkish…), not just Cairo. The "Made for counters like these" section stops being a Cairo photo gallery: replace it with a "Every counter, every language" section built in code (see item 3). Keep at most one Cairo photo, captioned as one example. Shop currency is a setting (EGP, USD, EUR, GBP, AED, SAR, INR, TRY, MXN…), formatted with `Intl.NumberFormat`. The sample café keeps EGP, so the demo still shows a non-US example.
- [x] **2. Hero in motion.** The hero tells the story without scrolling. Customer asks type themselves in, in several languages and scripts, and fly into the stock list. Matching rows pulse and re-sort (FLIP), and the lost-money total counts up. The motion runs on CSS and `requestAnimationFrame` with no new animation library unless it is clearly worth it. Respect `prefers-reduced-motion` and keep 60 fps on a mid-range phone.
- [x] **3. "Every counter, every language" section.** An endless two-row marquee of real-looking asks in many scripts. Hovering or tapping one shows the item it grouped into. A scroll-driven moment collapses about 12 different spellings into 3 items, which makes the AI grouping visible.
- [x] **4. Scroll choreography for the rest of the page.** How-it-works steps get scroll-linked transitions for each state of the phone mock. The pricing and FAQ sections get reveals, a magnetic primary button, and a closing CTA with a big animated "lost this week" counter. Choose quality over quantity, keep reduced-motion support, and add no layout shift.
- [x] **5. Plain-language weekly briefing.** The top of the owner's week shows three sentences: what to stock, what is rising, and what to drop. Bedrock writes them from the report JSON, with a deterministic template fallback when AI is not available. Add unit tests for the template.
- [x] **6. Rising and new requests.** Detect items whose asks this week beat their 4-week average by 2× or more (needs at least 3 asks), plus first-time items. Show them as "Rising" and "New" badges in the stock list and the briefing. Pure functions in `src/lib/report.ts`, with tests.
- [x] **7. "What it would have earned" projection.** For each item: monthly revenue if stocked = asks per week × price × 4.3, with an optional margin setting. Show the projection in the item detail and in the briefing. Pure function, with tests.
- [x] **8. Counter works offline.** Requests made with no connection go into a local queue (`localStorage`), show as "waiting to send", and sync when the connection comes back, with idempotency keys so nothing is counted twice. Add the server-side idempotency column in a new migration.
- [x] **9. Interface in Arabic and English.** A language switch on the counter and owner pages, with RTL layout for Arabic. Keep strings in one dictionary per language. The counter page follows the browser language by default.
- [x] **10. Shareable weekly card.** "Share this week" renders a 1080×1350 PNG (item list and total), for WhatsApp or Instagram, made on the client with canvas.

## Loop protocol (EGM-lite, autonomous)

Based on `google/elephant-goldfish-model` (`egm-lite`). The owner has given standing approval at each gate.

1. **Elephant: critique and checklist.** Read the item, the code it touches and `docs/standards.md`. Write `egm_lite_checklist.md` at the repo root (git-ignored), with targets, risks and the test plan. Split the work into slices with **no overlapping files**.
2. **Goldfish spec review.** A fresh subagent with no conversation gets only the checklist and the item text. Fix P0 and P1 findings in the checklist. Record CONTESTs.
3. **Exec, multi-agent.** One implementation subagent per slice, run in parallel, each limited to its own files. The elephant integrates the slices.
4. **Verify.** On the remote: `npm run typecheck && npm run lint && npm test && npm run build`. Take screenshots at 1440×900 and 360×800 and look at them. Fix what is broken.
5. **Goldfish diff review.** A fresh subagent gets the checklist plus the full diff. Fix P0 and P1 findings, then verify again.
6. **Close.** Tick the item here, add a line to `docs/build-log.md`, commit on `feat/missed-sales` (`type: summary`), and go to the next item.
