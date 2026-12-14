# 07 — Design System & Anti-Vibe-Code Rules

Target feel: **price-tag fintech**. Clean white, ink-black type, prices set large in tabular figures, one deep-green accent. Calm and credible, closer to Stripe/Zerodha/Carwow than to a generated landing page. (Direction chosen 2026-12-14 for the GroupDrive redesign.)

## Principles
1. Clarity over decoration. Every element earns its place.
2. Numbers are the hero: prices, savings, counts. Tabular figures, strong hierarchy.
3. Trust visible: verification badges, itemised breakdowns, plain-language guarantees.
4. Restraint: one accent, flat surfaces, subtle borders, minimal motion.

## Banned (these scream "vibe coded")
Purple-to-blue gradients; glassmorphism/blur cards; neon glows; emoji as icons; centered-everything hero with giant gradient text; 3-column generic feature cards with icon circles; fake testimonials/logos; stock handshake photos; "Revolutionize/Seamless/Unlock" copy; random rounded-3xl everywhere; mixed icon libraries; lorem ipsum; animated confetti.

## Tokens
```css
:root{
  /* neutral: white page, ink type */
  --bg:#FFFFFF; --surface:#FFFFFF; --surface-subtle:#F5F5F3; --border:#E6E6E3; --border-strong:#CACAC5;
  --muted:#5B5B57; --text:#0B0B0A;
  /* accent: deep green = savings/trust, single accent */
  --accent:#0F6B4F; --accent-hover:#0A543D; --accent-soft:#E7F2EC;
  /* semantic */
  --success:#1E7B4F; --warn:#B45309; --danger:#B42318; --info:#1D4ED8;
  /* radius: crisp */ --r-sm:6px; --r-md:8px; --r-lg:12px;
  /* shadow: borders do the work; shadows only for overlays and hover lift */
  --sh-1:0 1px 2px rgba(11,11,10,.04); --sh-2:0 8px 24px rgba(11,11,10,.08);
}
[data-theme=dark]{ --bg:#0B0B0A; --surface:#131312; --surface-subtle:#1B1B19; --border:#2A2A27; --muted:#A6A69F; --text:#F5F5F2; --accent:#36C08E; --accent-soft:#122920; }
```
Utilities: `.price` (display face, tabular figures, tight tracking) for every rupee figure that matters; `.eyebrow` (12px uppercase muted label) for section labels.
Verify contrast >= 4.5:1 (text) and 3:1 (UI) before shipping tokens.

## Type
- Display/headings: **Inter Tight** (600). Body: **Inter** (400/500). Numbers: `font-variant-numeric: tabular-nums`. Optionally one serif accent for editorial pages (e.g., Fraunces) — max one usage pattern.
- Scale (px): 12, 14, 16, 18, 20, 24, 32, 44. Line-height 1.5 body, 1.15 display.

## Layout
- 4px base grid; spacing 4,8,12,16,24,32,48,64,96. Max content 1200px; reading width 680px.
- 12-col desktop, 4-col mobile. Sticky bottom CTA bar on mobile pool pages.

## Core components (build in this order)
Button, Input/Select/Slider, Badge, Card, Tabs, Dialog/Sheet, Toast, Table, Progress, Stepper, Skeleton, EmptyState, Avatar(initials), VerifiedBadge.
Domain: `PoolCard`, `PoolProgress` (min/target markers), `Countdown`, `PriceBreakdown` (collapsible itemised list), `BidCompare` (up to 3 columns, best value per row highlighted), `SavingsChip`, `DealerCard`, `Timeline`.

## Key screens (wireframe before code)
1. Home: headline with a single live example (real pool, real numbers), budget slider CTA, 3-step explainer, trust strip, dealer CTA, FAQ.
2. Model page: variants table, price range, open pools, "Start a pool".
3. Pool page: progress, countdown, join sheet, anonymised activity, share.
4. Bid compare: table, itemised, sticky accept bar.
5. Dealer portal: demand list, bid form with live on-road calculator.
6. Admin: dense tables, filters, audit trail.

## Page rules (redesign)
- One job per page, stated in the first screen, with one primary button.
- Home has at most 6 sections: hero with a real price example, open pools, budget search, how it works, why us (comparison), FAQ + close.
- Say each promise once per page (privacy, ₹0 fee). Detail lives on its own page.
- Mobile: primary action always reachable (sticky bar on pool pages); filters in a sheet, never above results.
- Buyer-facing copy uses plain words: "pool" not "cohort", "your number stays private" not "AES-256", "offer" alongside "bid".

## Content rules
Plain English, rupees as `₹12.4 lakh` with exact figure on hover/expand. Explain jargon (TCS, RTO) inline. No exclamation marks. Never promise a specific discount; show ranges and past verified results.

## Motion
150-200ms ease-out for state changes only. Respect `prefers-reduced-motion`. No parallax, no scroll-jacking.

## States
Every data view: skeleton, empty (with next action), error (retry), success. Form errors inline + summary.

## QA gates
axe-core zero serious issues; Lighthouse mobile perf >= 90, a11y >= 95; visual regression on key screens (Playwright screenshots); manual review at 360/768/1280.
