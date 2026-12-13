# Groupify → GroupDrive Gap Analysis & Adoption Matrix

- **Audit Date:** 2026-12-13 (Chrome `1440×900` & `390×844` via `127.0.0.1:9222`)
- **Per-Page Harvests:** `references/teardowns/groupify-pages/` (`home.md`, `how.md`, `about.md`, `contact.md`, `car-detail.md`, `join-group.md`, `auth-states.md`, `global.md`)
- **Captures Archive:** `references/captures/groupify-adoption/` (`81` screenshots; git-ignored)
- **Precedence Note:** `AGENTS.md` / `CLAUDE.md` (`docs/02-PRD.md` > `docs/03-requirements.md` > `docs/07-design-system.md` > `docs/14-security-privacy-playbook.md`) govern every decision below.

---

## Tier-2 Approval Gate (Stop & Ask Before P0/P1 Coding)

Per `AGENTS.md` and task instructions, the following items touch database schema, auth/join flows, or global nav/copy parity and require explicit approval before implementation begins:

1. **Tier-2 Schema Migration A — Persisted Contact Inquiries (`contact_inquiries` table + RLS + Admin Inbox):**
   - **Why:** Groupify's `/contact` drops submissions silently; requirements specify persisted `/contact` submissions (`Zod`, CSRF, IP rate limit, Turnstile) visible inside `/admin`. `docs/02-PRD.md` / `schema.ts` currently only cover `/grievance` (`deletion_requests`).
   - **Proposed Schema:** Add `contact_inquiries` (`id`, `name`, `phone_encrypted` / optional `phone_hmac` or masked suffix only, `email_optional`, `subject`, `city_slug`, `message`, `ip_hash`, `consent_granted`, `status` [`new`/`triaged`/`resolved`], `created_at`) + strict RLS (`anon`/`buyer`/`dealer` insert-only or server API insert; `admin` read/update-only — raw phone NEVER exposed cleanly in client exports).
2. **Tier-2 Schema Migration B — City Expansion `"Notify me"` Waitlist (`city_waitlist` table + RLS):**
   - **Why:** Coverage strip on `/` should replace Groupify's 19 dead `"Soon"` links with consented `"Notify me"` capture (city, optional email or encrypted +91 mobile, `consents` / DPDP checkbox, IP hash, deduplication).
3. **Tier-2 Auth / Join UX Integration — Unified One-Sheet `JoinPoolSheet` on `/cars/[slug]` & `/pools/[id]`:**
   - **Why:** Currently `StartPoolButton.tsx` and `PoolActionsPanel.tsx` redirect unauthenticated buyers away to `/login?next=...`. Integrating a 4-step Dialog/Sheet (`1) Variant & Colour -> 2) +91 Phone & DPDP Consent -> 3) 6-Digit OTP -> 4) Confirmation Summary + Share Link + Q&A Link`, plus `"Maybe later"` dismiss) keeps our exact hardened `/api/auth/request-otp`, `/api/auth/verify-otp`, and `/api/pools/join` server routes (zero security weakening) while removing multi-page drop-off. For first-time buyers (`SIGNUP_DETAILS_REQUIRED`), full name is collected cleanly inside Step 2 or Step 3 without bypassing consent.
4. **Navigation Label Parity (`PrimaryNav.tsx` & Hero Header):**
   - **Option A (Prompt Section E exact):** `Find by Budget` (`/#budget`), `Browse Cars` (`/cars`), `How It Works` (`/how-it-works`), `About` (`/about`), `Contact` (`/contact`), plus `Active Pools` (`/pools` or under Hero/footer), `Sign in`, primary CTA `Find My Car`.
   - **Option B (Preserve existing E2E routes):** Keep `Explore Cars`, `Active Pools`, `How It Works`, `For Dealers`, `About`, `Contact`, `Trust & Privacy`, `Sign in`, plus primary `Find My Car` CTA. *(Confirm preference; E2E tests update cleanly either way.)*

---

## Merged Gap Analysis Matrix (Every Harvested Feature)

### Page 1: Home (`/`)

| Groupify behaviour | GroupDrive today (file & route) | Decision | Priority | Owner file |
|---|---|---|---|---|
| Fixed header (`62px`), primary nav links, `Sign In`, primary CTA `Find My Car →`, mobile drawer (`#drw`) | `SiteHeader.tsx`, `PrimaryNav.tsx`, `MobileNavSheet.tsx` across all routes (`1440/1280` single line; drawer works; uses `Explore Cars`, `Active Pools`, `For Dealers`, `Trust & Privacy`, `Sign in`; lacks `Contact` & `Find My Car` primary CTA) | **improve** — add `/contact` link & clear `Find My Car` header CTA alongside Sign In; preserve accessible contrast & drawer padding | P0 | `apps/web/components/layout/SiteHeader.tsx`, `PrimaryNav.tsx`, `MobileNavSheet.tsx` |
| City selector pill (`Showing deals for Ahmedabad ▼` -> searchable dropdown `#cityPanel`, overflows mobile edge) | Static `Mumbai MMR` pill in `SiteHeader.tsx` (`line 32`) + `LAUNCH_MARKET_COVERAGE` in `app/page.tsx` (`line 76–80`); no broken city switcher | **improve** — keep Mumbai MMR active indicator in header + link smoothly to interactive Coverage `"Notify me"` selector on `/` (no non-functional fake switcher that ignores Mumbai prices) | P1 | `apps/web/components/layout/SiteHeader.tsx`, `apps/web/components/domain/CityCoverageSection.tsx` |
| Split hero: H1, 1-line subtitle, primary + secondary CTA, 3 trust pills, hero visual (`hero-car.jpeg` with fake button text) | `app/page.tsx` (`lines 68–266`): H1, 3 studio photos, live `PoolProgress` hero pool card (`Tata Nexon · Mumbai`), `Explore cars`, `Sign in free`, `How GroupDrive works`, 4 trust bullets | **already done / improve** — keep GroupDrive's superior live pool hero card & studio media; refine primary CTAs (`Find Cars in My Budget` / `Sign in`) cleanly | P1 | `apps/web/app/page.tsx` |
| Continuous horizontal marquee ticker (`36s`) | Absent (`app/page.tsx`) | **adopt (improved)** — replace marquee with 1 calm, dismissible static live pool status banner sourced from real DB open pool count (`prefers-reduced-motion` compliant, zero animation churn) | P1 | `apps/web/components/domain/PoolAnnouncementBar.tsx`, `app/page.tsx` |
| Budget Explorer: slider (`3–220`), live counter, 8 bracket chips, info strip, 6 fuel chips, sort dropdown, search, `Show all` button (initial 8 cards), empty state | `BudgetExplorer.tsx` (`lines 15–241`) + `app/page.tsx` (`compact` shows `6` cards): `6L–65L+` **linear** slider, 5 presets, single-select fuel chips (no counts), working Sort select, Search + Brand + Body (`MPV`) + Open Pools filters on `/cars`, generic EmptyState | **improve** — non-linear slider ticks + `aria-valuetext`, `aria-live` readout `"N cars across M brands, K with an open pool"`, bracket chips single-select + synced on slider move, multi-select fuel chips with live per-fuel counts, `"Most buyers joined"` sort option, URL state persistence (`history.replaceState`/query sync + Back button restore), contextual empty-state recovery actions (`"Raise budget to ₹X to see N cars"` & `"Clear fuel filter"`), `"Show all N cars"` expander (`8–12` initial on `/cars`), skeleton shimmer state, and sticky mobile filter bar + bottom Sheet (`Fuel` & `Sort`) | P0 | `apps/web/components/domain/BudgetExplorer.tsx`, `apps/web/components/ui/slider.tsx`, `apps/web/app/(buyer)/cars/page.tsx` |
| Car card anatomy (`Photo`, logo, `"Group forming"`, model/brand, on-road range + city, fuels, variants, single CTA; Swift `₹0` / `0 variants` bugs) | `BudgetExplorer.tsx` (`lines 254–360`) + `CarMediaFrame.tsx`: studio/Wikimedia photo (`16:10`), `"7 joined"` pill, brand/segment, fuel/trans, real range (`₹X – ₹Y`) & `trims` count, `/cars/[slug]` + `/pools/[slug]` CTAs | **improve** — extract pure validated `lib/catalog/card-view-model.ts` rejecting `<= 0` price or `0` variants (with unit tests); add clean blur placeholder/AVIF-WebP `CarMediaFrame`; text-only monogram badge; real pool badge (`"Open · 7 of 12 joined"`, `"Bidding live"`, `"Start a pool"`); single primary CTA + secondary `"Compare"` action (drawer/comparison bar); enforce strict card-data unit + E2E non-zero assertion across all 46 models | P0 | `apps/web/lib/catalog/card-view-model.ts`, `apps/web/components/domain/BudgetExplorer.tsx`, `apps/web/components/domain/CarMediaFrame.tsx`, `apps/web/components/domain/CarCompareDrawer.tsx` |
| Browse by Brand grid + brand modal (`#brands` / `#shov`, z-index trap, unclickable cards) | `BrandShowcase.tsx` + `app/page.tsx` (`lines 290–308`): 12 OEM tiles (`XX` monogram, live pool badge, model count, starting price) + Radix `Dialog` with focus trap/ESC & working `/cars/[slug]`, `/pools/[slug]`, `/cars?brand=` links | **improve** — verify Radix `Dialog` trigger focus return cleanly in Playwright; refine brand card spacing & modal pool status wording; allow `?brand=` quick deep link polish | P1 | `apps/web/components/domain/BrandShowcase.tsx` |
| Stats strip (`15+ brands`, `100+ models`, `45+ dealers`, `₹0`) | `app/page.tsx` (`lines 393–408`): computed DB `<dl>` strip (`Mumbai MMR`, `46 models · 98 trims`, `5 open cohorts`, `24h ack · 48h triage`) | **already done / improve** — surface explicit verified stats row cleanly (`12 OEM brands`, `46 verified models`, `Verified dealers` count from DB, `₹0 Buyer fee`) strictly from real DB queries | P1 | `apps/web/app/page.tsx`, `apps/web/lib/queries/catalog.ts` |
| Simple 3-step process + `"See full process →"` (broken link) | `HowItWorksInteractive.tsx` (4 interactive step tabs) linked on `/how-it-works` | **already done / improve** — ensure concise 3-or-4 step clarity matching Section E without bloat and valid `<Link href="/how-it-works">` CTA | P1 | `apps/web/components/domain/HowItWorksInteractive.tsx`, `apps/web/app/page.tsx` |
| Why Groupify (`2×2` cards, unverified perks, emojis) | `app/page.tsx` (`lines 345–389`): 4 clean governance/value cards with Lucide icons (`Cars-Only Focus`, `₹0 Buyer Fee`, `DPDP Privacy`, `GSTIN + OEM Audit`) | **already done** — keep strictly true claims only (zero emojis, zero unverified accessory/delivery promises) | P2 | `apps/web/app/page.tsx` |
| Comparison table (`Groupify vs. Going Alone`, 6 rows) | `HomeProofTabs.tsx` (`lines 21–46, 104–129`): compares `Solo Walk-In` vs `WhatsApp Group` vs `GroupDrive Sealed Pool` across `4` safeguard rows | **improve** — refine to max `6` crisp factual rows (adding `Fee & Direct Invoicing` & `Price Breakdown Transparency` without promising unbid freebies) | P1 | `apps/web/components/domain/HomeProofTabs.tsx` |
| Coverage (`Ahmedabad Live` + 19 dead `"Soon"` pills) | `app/page.tsx` (`lines 410–418`): `Mumbai MMR · Live Pilot` + 5 static `Planned (P3)` badges | **adopt + improve** — make planned cities interactive `"Notify me"` waitlist buttons/modal capturing city + contact (email or +91 phone) + explicit DPDP consent (`Tier-2 Schema B`), zero dead links | P1 | `apps/web/components/domain/CityCoverageSection.tsx`, `apps/web/app/api/waitlist/route.ts` |
| Closing CTA & Multi-column Footer | `app/page.tsx` (`Dealers CTA` + `FAQ`) & `SiteFooter.tsx` (Brand, `Buyers`, `Dealers`, `Trust & DPDP Compliance` links + legal disclaimer) | **improve** — add clean Buyer closing CTA band (`Find Cars in My Budget` + `Browse Active Pools`) and add `/contact` link inside `SiteFooter.tsx` | P1 | `apps/web/app/page.tsx`, `apps/web/components/layout/SiteFooter.tsx` |

### Page 2: How It Works (`/how/` → `/how-it-works`)

| Groupify behaviour | GroupDrive today (file & route) | Decision | Priority | Owner file |
|---|---|---|---|---|
| Top header (`Sign In`, `Find My Car`) & `Home › How It Works` breadcrumb (all broken on `/how/`) | `SiteHeader.tsx` works; `app/(marketing)/how-it-works/page.tsx` lacks `<nav aria-label="Breadcrumb">` | **improve** — add clean accessible breadcrumb matching `cars/[slug]` | P1 | `apps/web/app/(marketing)/how-it-works/page.tsx` |
| 5-step process with Tip boxes + FAQ accordion + Bottom CTA | `HowItWorksInteractive.tsx` + Buyer vs Dealer split (`lines 23–67`) + `/cars` & `/pools` CTAs; lacks inline FAQ preview & tip boxes | **improve** — add concise tip callouts & compact expandable FAQ block (`3–4` key Qs) linking to `/faq`, explicitly contrasting GroupDrive 1:1 private pools against WhatsApp groups | P1 | `apps/web/app/(marketing)/how-it-works/page.tsx` |

### Page 3: About (`/about/` → `/about`)

| Groupify behaviour | GroupDrive today (file & route) | Decision | Priority | Owner file |
|---|---|---|---|---|
| Hero + Breadcrumb + Mission & Quote block (`201C` bug) + 3 Value cards + Story timeline (`15+ brands` claim) + Founding Member CTA | `app/(marketing)/about/page.tsx`: Mission bullets, Live Pilot DB Snapshot (`46` models, `12` brands, `98` variants, `5` open pool models), `3` Operating Principles, `3`-Phase Roadmap, CTAs to `/cars`, `/dealer/apply`, `/grievance`; missing breadcrumb & `/verification`/`/pricing-model` inline links | **improve** — add accessible breadcrumb (`Home / About`), Founder Thesis callout card (clean lucide icon, zero `201C` glyph bug), and explicit links to `/verification`, `/pricing-model`, and `/contact` | P1 | `apps/web/app/(marketing)/about/page.tsx` |

### Page 4: Contact (`/contact` → `/home/contact/`)

| Groupify behaviour | GroupDrive today (file & route) | Decision | Priority | Owner file |
|---|---|---|---|---|
| Contact details card (email, address, hours, dealer partnership note) | `app/(marketing)/grievance/page.tsx` only (DPDP/dispute text page; no `/contact` route or support desk details) | **adopt** — build `/contact` with Mumbai MMR pilot support hours, DPDP grievance contact link, and direct `/dealer/apply` fast-track card | P0 | `apps/web/app/(marketing)/contact/page.tsx` |
| Inquiry form (`Name`, `+91 Phone`, `Email`, `Subject`, `Message`, silent fake success bug, broken labels) | Absent (`app/(marketing)/contact` does not exist; zero DB storage for contact messages) | **adopt + fix** — full accessible React Hook Form / Zod form (`ContactForm.tsx`), Turnstile, CSRF + rate limit (`POST /api/contact`), stored in Postgres `contact_inquiries` table (`Tier-2 Schema A`), visible & triageable in `/admin` (`AdminConsoleClient.tsx`), explicit loading/validation/error/success confirmation states | P0 | `apps/web/app/(marketing)/contact/page.tsx`, `components/domain/ContactForm.tsx`, `app/api/contact/route.ts`, `apps/web/lib/db/schema.ts`, `components/domain/AdminConsoleClient.tsx` |

### Page 5: Single Car Page (`/cars/<slug>/` → `/cars/[slug]`)

| Groupify behaviour | GroupDrive today (file & route) | Decision | Priority | Owner file |
|---|---|---|---|---|
| Bare WP `single.php` (`nav` overlap bug, distorted 390px photo, empty content, zero price/variants) | `app/(buyer)/cars/[slug]/page.tsx`: Breadcrumb, `CarMediaFrame`, `ModelSavingsCalculator`, full `Variants` MH RTO/1+3/TCS matrix, Active Pools, `Compare Similar Cars` (`3` cards) | **already done / improve** — add compact model-buying FAQ block at bottom + crisp `Start/Join` inline trigger opening `JoinPoolSheet` directly per variant | P0 | `apps/web/app/(buyer)/cars/[slug]/page.tsx`, `apps/web/components/domain/JoinPoolSheet.tsx` |
| Head meta (`description`, OG image, JSON-LD missing on Groupify) | `app/(buyer)/cars/[slug]/page.tsx` inherits generic root `metadata` (no per-car `generateMetadata`, OG image, or JSON-LD) | **improve** — add `generateMetadata` (dynamic title, on-road summary description, `openGraph.images`) + sanitized `Vehicle`/`Product` JSON-LD | P1 | `apps/web/app/(buyer)/cars/[slug]/page.tsx` |

### Page 6: Join-Group Flow (`#loginMod` + `/join-group/` → `JoinPoolSheet` & `/pools/[id]`)

| Groupify behaviour | GroupDrive today (file & route) | Decision | Priority | Owner file |
|---|---|---|---|---|
| Contextual modal `#loginMod`: car chip -> details -> OTP -> confirmation + `"Maybe later"` (hidden behind `#shov`, redirects to WhatsApp group, `/D/g` bug) | `StartPoolButton.tsx` (`cars/[slug]`) & `PoolActionsPanel.tsx` (`pools/[id]`): when signed out, redirects away to `/login?next=...` instead of inline 1-sheet flow; post-join uses toast + page refresh without dedicated confirmation summary card | **adopt + improve** (`Tier-2 Auth UX`) — build shared `JoinPoolSheet.tsx` (`1) variant/colour/exchange/finance -> 2) +91 mobile & DPDP consent (+ fullName if new account) -> 3) 6-digit OTP -> 4) Confirmation Summary` showing cohort rank/progress, what happens next, copyable anonymised pool link, link to in-app Q&A, 1:1 WhatsApp opt-in note, and `"Maybe later"` close); zero WhatsApp groups | P0 | `apps/web/components/domain/JoinPoolSheet.tsx`, `StartPoolButton.tsx`, `PoolActionsPanel.tsx` |
| Broken `/join-group/` WP remnant with raw PHP | GroupDrive uses `/pools` + `/pools/[id]` cleanly | **skip** — never create `/join-group`; keep `/pools` & `/pools/[id]` | P2 | — |

### Page 7: Sign In / Logged-In States (`/login` & `SiteHeader`)

| Groupify behaviour | GroupDrive today (file & route) | Decision | Priority | Owner file |
|---|---|---|---|---|
| Header Sign In broken on subpages; logged-in pill broken (`onclick=logoutUser`); client `localStorage` auth | `SiteHeader.tsx` + `/login` + `user_sessions` + `OtpLoginForm.tsx` work across all routes; signed-in header shows `<Link href="/dashboard|dealer|admin">{publicDisplayName}</Link>` (no direct header Sign Out action without opening dashboard) | **already done / improve** — keep existing workspace link test-compatible and add a clean compact Header Sign Out button (or dropdown action) calling `POST /api/auth/logout` | P1 | `apps/web/components/layout/SiteHeader.tsx`, `apps/web/components/layout/HeaderLogoutButton.tsx`, `MobileNavSheet.tsx` |
| Public `wp-sitemap-posts-groupify_users-1.xml` leaking 380 user URLs | Safe today (`no user sitemap`) | **skip / enforce** — explicitly verify `app/sitemap.ts` NEVER includes `users` or `poolMembers` | P0 | `apps/web/app/sitemap.ts` |

### Page 8: Global (`404`, Empty, Loading, Footer, Meta, Accessibility, Speed)

| Groupify behaviour | GroupDrive today (file & route) | Decision | Priority | Owner file |
|---|---|---|---|---|
| Broken stock 404 overlapped by fixed navbar | Missing `app/not-found.tsx` (renders bare Next.js default 404) | **adopt + improve** — create branded custom `app/not-found.tsx` with clear recovery links (`/`, `/cars`, `/pools`, `/contact`) and zero header overlap | P0 | `apps/web/app/not-found.tsx` |
| Missing OG meta, robots, dynamic sitemap | `app/layout.tsx` has root title/description + `/icon.svg`, but lacks `openGraph` / `twitter` defaults, `app/sitemap.ts`, and `app/robots.ts` | **improve** — add `app/sitemap.ts` (static pages + dynamic car slugs + public pool slugs ONLY), `app/robots.ts`, and root OG metadata defaults in `layout.tsx` | P1 | `apps/web/app/sitemap.ts`, `apps/web/app/robots.ts`, `apps/web/app/layout.tsx` |
| Missing skeletons on catalog / image blur | `app/loading.tsx` & `components/ui/skeleton.tsx` exist, `BudgetExplorer` swaps synchronously without visual loading feedback or `CarMediaFrame` blurDataURL | **improve** — add filter skeleton / transition indicator in `BudgetExplorer`, `images.formats: ['image/avif', 'image/webp']` in `next.config.ts`, subtle inset frame polish | P1 | `apps/web/next.config.ts`, `apps/web/components/domain/BudgetExplorer.tsx`, `CarMediaFrame.tsx` |
| Stripped focus rings (`outline: none`), unloaded fonts, `<div onclick>`, unlabeled inputs | Enforced via `globals.css` + `axe-core` WCAG 2.2 AA E2E across `1280/768/360` + `next/font/google` (`Instrument Sans` & `Inter`) | **already done / audit** — ensure all new modals/sliders/accordions/forms preserve `>= 44px` touch targets, `aria-valuetext`, `aria-live`, focus trap, and dark-mode parity | P0 | `apps/web/app/globals.css`, `e2e/*.spec.ts` |

---

## Known Data & Asset Gaps (`VERIFY` before launch)
1. **Unverified image asset (`1 / 46` models):** `maruti-invicto` currently displays the clean `#EFECE4` reference fallback frame (`image-generator` quota was exhausted and no CC-licensed standalone `Invicto` photo exists on Wikimedia Commons/Flickr).
2. **OEM Price Snapshot Date (`2026-12` seed):** Reference ex-showroom prices in `db/seed.ts` remain static seed values until live admin/OEM refresh or dealer sealed bids supersede them during bidding.
