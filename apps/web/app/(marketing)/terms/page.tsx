import { EditorialPage } from "@/components/layout/EditorialPage";

export default function TermsPage() {
  return (
    <EditorialPage
      eyebrow="Marketplace Terms"
      title="Terms of Use"
      lead="Marketplace role disclosure, bidding obligations, and booking boundaries."
      noteBanner="DRAFT FOR LEGAL REVIEW — Must be signed off by Indian counsel before general commercial launch or Phase 2 escrow flows."
      sections={[
        {
          heading: "1. Lead and pool-aggregation role",
          paragraphs: [
            "GroupDrive operates an online discovery and sealed-quote aggregation platform connecting prospective vehicle buyers with GST and OEM-authorised dealerships. GroupDrive is not an automotive dealer, manufacturer, insurer, or lender.",
          ],
        },
        {
          heading: "2. Vehicle purchase & payment directly with dealer",
          paragraphs: [
            "In MVP, GroupDrive collects ₹0 from buyers. All booking amounts, loan agreements, RTO registrations, vehicle deliveries, and factory warranties are contracted directly between buyer and authorised dealer.",
          ],
        },
        {
          heading: "3. Authorised dealer conduct",
          paragraphs: [
            "Dealerships attest that submitted bids include no undisclosed mandatory fees and strictly refrain from harvesting, reselling, or transferring revealed buyer information outside fulfilling the awarded vehicle booking.",
          ],
        },
      ]}
    />
  );
}
