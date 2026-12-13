# Prompt 01 — Teardown with the website cloner

Read CLAUDE.md, docs/04-competitor-analysis.md, docs/08-website-cloner-workflow.md and references/competitors.md.

Task: for each site in the "Order of teardowns" list in docs/08:
1. Use the website-cloner skill to capture desktop (1440) and mobile (390) screens, and the page structure. Save to references/captures/<site>/ (git-ignored).
2. Fill references/teardowns/_TEMPLATE.md into references/teardowns/<site>.md.
3. Resolve every VERIFY item in docs/04 for that site and note the answer.

Constraints: analysis only. Do not copy their code, text, or assets into the app. No bulk crawling.

When all sites are done, write references/synthesis.md (feature matrix, unified sitemap, component list, wireframe list, gaps). Then stop and summarise decisions for review.
