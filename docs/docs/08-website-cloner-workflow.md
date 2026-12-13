# 08 — Website Cloner Workflow

Purpose: use the installed website-cloner skill to **study** reference sites (structure, flows, components, tokens), then build our own original product. Cloning is for analysis, not for shipping their code or content.

## Ground rules
- Do not ship copied HTML, CSS, JS, images, logos, icons, fonts bundled by them, or copy text.
- Reproduce **patterns**: IA, flow order, component behaviour, layout proportions.
- Small startups' sites are copyrighted too. Treat them the same way.
- Respect robots.txt and ToS; no bulk crawling, no login-gated scraping, no car-data scraping from CarDekho/Cars24.
- Keep captures in `references/captures/` (git-ignored). Only teardown markdown is committed.

## Per-site procedure
1. Run the cloner on the URL (desktop 1440px and mobile 390px). Save screenshots and a DOM/structure export to `references/captures/<site>/`.
2. Fill `references/teardowns/_TEMPLATE.md` -> `references/teardowns/<site>.md`.
3. Extract tokens as observations only (colors, type scale, spacing) into the teardown, not into our code.
4. Map their flow step by step; count taps and form fields; mark friction.
5. Write "Take / Avoid / Differentiate".
6. For app-only references (SabMilo): use Play Store screenshots and description; note onboarding steps.
7. For GitHub repos: read README, schema, and key flows; list ideas; never copy code (licence unknown).

## Order of teardowns
1. cartogether.in 2. groupify.co.in 3. hivekaro.com 4. hivebuying.com 5. SabMilo (Play Store) 6. groupwe (site/linkedin) 7. buyersgroup.in 8. togetherbuying.in 9. cars24.com/new-cars 10. carwow.co.uk (UX bar) 11. stripe.com or zerodha.com (visual bar)

## Synthesis step
After all teardowns, produce `references/synthesis.md`:
- Feature matrix (rows = features, columns = sites) with our decision per row.
- Unified IA/sitemap.
- Component list with source inspiration.
- Final wireframe list (feeds docs/07 key screens).
- Gaps nobody covers (feeds roadmap).

## Quality check for "not vibe coded"
Compare our screens against the design bar sites: spacing rhythm, type hierarchy, density, empty/error states. If a screen looks like a template, redo the layout from the wireframe, not from a prompt.
