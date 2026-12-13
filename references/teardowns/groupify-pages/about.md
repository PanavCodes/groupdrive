# Groupify Page Harvest — About Us (`/about/`)

- **Source URL:** `https://groupify.co.in/about/` (nav links as `/about`, `about.php`, ID `349`)
- **Viewports & Slices:** `1440×900` (`1440-slice-01.png`..`04.png`) & `390×844` (`390-slice-01.png`..`07.png`)
- **Captures:** `references/captures/groupify-adoption/about/`
- **Observed CSS / DOM Notes:** Page height `3091px` (1440px) / `5299px` (390px). Clean alternating 2-column mission + quote block, 3-column values cards, vertical milestone timeline, and bottom CTA.

| Feature/section | How it behaves | Why it works for the user | Flaw seen | GroupDrive target route/component | Decision (take / improve / skip) | Priority |
|---|---|---|---|---|---|---|
| Mission hero (`Home › About Us`) | Dark banner with breadcrumb, headline, and one-line founder motivation | Immediately frames problem statement (solo buyer asymmetry) | Breadcrumb `Home` link & header `Sign In` / `Find My Car →` are broken | `app/(marketing)/about/page.tsx` (with working `<Link>` breadcrumbs & header) | **improve** | P1 |
| Two-column Mission + Quote Callout | Left prose explaining invoice asymmetry & collective leverage; right dark card with pull quote (`Founding Team`) | Balances narrative proof with scannable takeaway | `.am-quote::before` renders literal string **`201C`** in `48px` font above quote (unescaped CSS unicode bug) | `app/(marketing)/about/page.tsx` (use clean border-left callout or proper typography/lucide `Quote`, zero raw hex/broken entities) | **take** (clean mission + founder thesis layout without broken quote glyph) | P1 |
| Our Values (3 cards) | `Radical Transparency`, `Member First`, `Official Only` in clean 3-column card strip | Reinforces zero markup, zero lock-in, and direct showroom billing | Uses emoji/basic glyphs; omits DPDP privacy & honeytoken dealer-audit safeguards | `app/(marketing)/about/page.tsx` | **already done / improve** | P1 |
| Story & Milestone Timeline | Chronological cards (`2024` Idea → `Early 2025` Research → `Late 2026` Launch → `2027` Expansion) | Shows deliberate build & dealer onboarding story | Claims `"15 brands"` (only `9` live) and `"45+ dealers"` (unverified) | `app/(marketing)/about/page.tsx` (transparent Phase 1 Mumbai pilot → Phase 2 escrow/PDF → Phase 3 multi-city roadmap + real DB stats + links to `/verification` and `/pricing-model`) | **improve** | P1 |
| Founding Member / CTA Card | Dark banner CTA `"Become a Founding Member"` + `"Find My Car & Join"` button | Converts trust readers back into buyer flow | CTA button calls dead `showPage('home')`; white-on-white footer `.fc` box | `app/(marketing)/about/page.tsx` | **improve** | P1 |
