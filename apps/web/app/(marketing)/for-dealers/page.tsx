import { EditorialPage } from "@/components/layout/EditorialPage";

export const metadata = { title: "For dealers" };

export default function ForDealersPage() {
  return (
    <EditorialPage
      eyebrow="For authorised dealers · Mumbai"
      title="Sell more cars without paying for leads"
      lead="See real buyers who have already chosen a model in your city. Send one sealed offer for the whole pool. Pay a fixed fee only when a car is delivered."
      sections={[
        {
          heading: "What you see before you bid",
          paragraphs: [
            "Once we verify your GSTIN and brand authorisation, you see open pools for your brands in your city. For each pool: how many verified buyers have joined, which variants and colours they want, and how many want an exchange or a loan quote.",
            "You do not see buyer names or numbers at this stage, and neither does anyone else.",
          ],
        },
        {
          heading: "How bidding works",
          paragraphs: [
            "You get 72 hours to send one offer. Other dealers cannot see your price, and you cannot see theirs. You can edit your offer until bidding closes.",
          ],
          bullets: [
            "Offer bigger discounts for bigger pools (for example 5+, 10+ and 20+ buyers).",
            "Itemise every line: ex-showroom, RTO, insurance, TCS, handling, FASTag and accessories.",
            "Confirm there are no other mandatory charges. This keeps the comparison fair for honest dealers.",
          ],
        },
        {
          heading: "When you win",
          paragraphs: [
            "Buyers who accept your offer and agree to share their details appear in your portal, one at a time. You can call them through our masked number or directly if they allow it. Bulk export is not available, and every contact is logged.",
          ],
        },
        {
          heading: "What it costs",
          paragraphs: [
            "Nothing to join or to bid. You pay a fixed fee for each car delivered through GroupDrive, invoiced monthly.",
          ],
        },
      ]}
      cta={{ label: "Apply as a dealer", href: "/dealer/apply" }}
    />
  );
}
