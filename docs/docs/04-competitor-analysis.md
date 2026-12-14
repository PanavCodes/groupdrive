# 04 — Competitor Analysis

Facts gathered 2026-12-13. **VERIFY** = recheck on live site during teardown (`docs/08`).

## A. Seed sites (user-provided)
| Site | URL | Model | Observed | Take | Avoid |
|---|---|---|---|---|---|
| CarTogether | https://cartogether.in | Verified buyer groups, dealers bid, direct purchase; EV/new cars, Delhi NCR | Homepage showed ~1 active group, ~1 verified buyer (very early) | Verified-group framing, dealer bidding, bulk-price messaging | Thin social proof, single region |
| Groupify | https://groupify.co.in | Budget-first, WhatsApp groups; Ahmedabad live, Mumbai "soon" | Budget slider onboarding | Slider onboarding, WhatsApp-native flow | Single city, light trust signals |
| HiveKaro | https://hivekaro.com/how-it-works/ | Anonymous community marketplace, blind dealer quotes | Anonymity + sealed quotes | Buyer anonymity until commit, sealed quotes | Vague pricing detail (VERIFY) |
| SabMilo | https://play.google.com/store/apps/details?id=com.ayratihom.sabmilo&hl=en_IN | Android group-buy app, multi-category | Low installs (100+) at check time | Mobile join flow, share-to-invite | Multi-category dilution |
| HiveBuying | https://www.hivebuying.com/blog/best-group-buying-platforms-available-in-india | Multi-category high-ticket group buying, strong SEO blog | Many "best platforms" posts | Educational content engine | Self-promotional listicles lack depth |

## B. Direct group-car competitors found
| Name | URL / source | Notes |
|---|---|---|
| GroupWe | https://www.linkedin.com/company/groupwe · https://tracxn.com/d/companies/groupwe/__qTv_PaX0dbYDO4uccOAAhk3T7svMEmU5LQj7i2PdHzQ | Delhi, est. 2020, Entente Technologies, <10 staff, ~$127K seed. New cars with finance, insurance, used exchange. Closest competitor. |
| BufferBuy | via Tracxn | Telangana, 2015, probably dormant |
| BuyTogether | https://buytogetherr.lovable.app/ | Multi-category prototype |
| Buyers Group | https://www.buyersgroup.in/ | Cars/property/appliances, expert negotiators |
| TogetherBuying | https://togetherbuying.in | Real estate group buying with broker-commission cashback (model idea only) |
| GroupBuy India | https://ssumanth.in/ | Neighbourhood groups, local pickup hubs |

## C. Demo repos (feature ideas only, not products)
- https://github.com/piyushmukhija9/autopool-india- : pooled buying, min 5 buyers per region, dealer reverse auction, kills accessory markups.
- https://github.com/Shrikant1a/carmilan-group-car-buying : join groups, request dealership quotes, compare.
- https://github.com/Vyam-jain21/groupcar : 20-buyer target, refundable deposits.

## D. Adjacent new-car platforms (no group mechanic)
| Name | URL | Takeaway |
|---|---|---|
| Carbaazi | https://yourstory.com/2016/08/carbaazi | Historical dealer quote marketplace; current status may be inactive (VERIFY) |
| RowthAutos | https://www.tribuneindia.com/news/business/bargaining-for-your-dream-car-just-a-click-away-402262 | Platform bargains on buyer's behalf; 1,200+ dealers claimed (VERIFY) |
| Mynewcar | https://yourstory.com/2015/11/mynewcar-funding | Old seed-stage new-car platform |
| Cars24 New Cars | https://www.cars24.com/new-cars/ | Exchange + financing in one flow; biggest threat |
| CarDekho | https://www.cardekho.com | Listings, offers, dealer locator; owns demand |
| JITO JIIF | https://www.autocarpro.in/NEWS/jito-jiif-facilitates-indias-largest-group-car-purchase-with-bmw-mercedes-and-toyota-124553 | Community group purchase of premium cars; proves community demand |

## E. Global references (UX and mechanics)
- **Carwow** (UK) — dealer-quote comparison UX; closest to our bid-compare screen.
- **TrueCar** (US) and **Costco Auto Program** — pre-negotiated pricing, certified dealers.
- **Pinduoduo** — group-buy mechanics and countdown urgency (use restraint).
- **Zerodha Kite/Coin, Stripe, Linear** — visual restraint, clarity, data density (design bar).

## F. Whitespace we occupy
1. Itemised, comparable on-road bids (nobody shows this properly).
2. Trust layer: verified dealers (GST + OEM authorisation), verified buyers, post-delivery proof.
3. Buyer privacy until commit.
4. Real design quality in a category full of template sites.
5. Mumbai Metropolitan Region density instead of national claims.

## G. Risks from competitors
- Cars24/CarDekho add group deals: win on dealer relationships and trust, stay city-dense.
- GroupWe raises funds: differentiate on transparency and UX.
- Dealer networks resist discounting: pitch volume certainty and zero marketing cost.

## H. Market research links
- Why group buying struggled in India: https://india.entrepreneur.com/news-and-trends/why-group-buying-could-never-find-many-takers-in-india/463712
- Gobillion (small-town group buying): https://yourstory.com/2021/09/group-buying-startup-gobillion-wants-to-encourage-/amp
- DealShare: https://startuptalky.com/dealshare-success-story/ · https://pymnts.com/?p=1233319
- Meesho: https://inc42.com/?p=265115 · https://techcrunch.com/2016/08/17/meesho-wants-to-make-selling-through-whatsapp-more-efficient-and-less-painful/
- Social commerce reports: https://inc42.com/buzz/social-commerce-in-india-poised-to-hit-16-bn-gmv-by-2025 · https://inc42.com/features/social-commerce-move-over-amazon-flipkart-theres-a-new-model-in-town
- Group buying (concept): https://en.wikipedia.org/wiki/Group_buying
Lesson from history: low-ticket group buying struggled on trust and logistics; high-ticket, dealer-fulfilled cars avoid the logistics problem but need trust and supply.

## I. WhatsApp-group risk observed across competitors
Competitors that route buyers to WhatsApp groups expose member numbers to all members. Our answer is in docs/14.

## J. Live teardown, 2026-12-14
Read manually from public pages (no scraping, nothing copied). Figures are what each site showed on the day; recheck before quoting them anywhere.

| Site | Discounts shown | People per pool | Notes |
|---|---|---|---|
| CarTogether (Delhi NCR) | None. States no discount is guaranteed until a dealer offer is published. | 1 active group: VinFast VF 6, 1 of 4 buyers (25%). Groups may target 2 to 50 buyers. | Counters: 1 group, 1 verified buyer, 5 dealers, 6 cities. Strong savings calculator (cash vs non-cash benefits, on-road table, EMI). Labels ICE brands as "Electric". |
| Groupify (Ahmedabad live) | No figures; "pre-negotiated" and "perks" claims only. | No member counts; every card says "Group forming". FAQ: 3 to 5 buyers is enough. | WhatsApp-group flow after 4-digit OTP. Data errors: Swift "₹10.0L – ₹0", many "0 variants", blank explorer counters. |
| HiveKaro | "Best prices" only, no numbers. | None shown; "thousands" claim with no counter. | Anonymous buyer IDs and blind quotes, explained well. Dead dealer footer links, © 2024, buyer dashboard URL showed the contact page. |
| HiveBuying (cars section) | "Up to" with no base price: Nexon 12%, Scorpio N 10%, Thar 8%, Baleno 8%. | Target 25 for every car. Joined: Scorpio N 12, Nexon 3, Thar 1, Baleno 0. "Active groups: 7", "Bought together: 67". | Counts do not reconcile. Car testimonials are for a scooter and a laptop. Groups page is behind login. |
| BuyersGroup | Not assessable; page nearly blank. | Not assessable. | Possibly JS-only or a placeholder. |
| Carwow (UK reference) | Average saving off list price per model, £1,706 to £3,946, recalculated daily, with a footnote explaining the method. | Not a group site. | Budget chips, per-card average saving, prominent review rating. |

### What this means for us
1. **Nobody publishes a verified discount from a completed deal.** The only hard numbers are unbacked "up to" claims. We keep the rule: no promised discounts. We show real examples (savings ledger, clearly labelled) and live counts instead.
2. **Pools are tiny or invisible everywhere.** Showing honest live counts is itself a trust signal. Home now shows "N active pools · M buyers in them right now" from the database (shipped 2026-12-14).
3. **Data quality is a competitor weakness.** Never ship a card with a ₹0 price, "0 variants" or an empty counter. Hide the field or show a real empty state (CLAUDE.md rule 7).
4. **Worth adapting (pattern only):** Carwow-style method footnotes on any saving figure; CarTogether's split of cash saving vs free extras in the offer comparison. Both need a PRD check before building.
5. **Already ahead:** budget chips plus slider, per-pool progress with "X more for dealer bids", itemised offers, no WhatsApp groups.
