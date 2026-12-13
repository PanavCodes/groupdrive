import { EditorialPage } from "@/components/layout/EditorialPage";

export default function PricingModelPage() {
  return (
    <EditorialPage
      eyebrow="Business Model"
      title="How GroupDrive Makes Money"
      lead="GroupDrive charges buyers ₹0 and holds zero vehicle deposits in MVP. Revenue comes solely from a fixed dealership success fee on delivered vehicles."
      sections={[
        {
          heading: "Free for car buyers",
          paragraphs: [
            "Joining pools, comparing sealed bids, asking anonymous Q&A, and confirming your preferred dealership cost ₹0. We never mark up ex-showroom prices, RTO fees, or insurance premiums.",
          ],
        },
        {
          heading: "Success fee paid by authorised dealers",
          paragraphs: [
            "Approved dealers pay a flat platform fee (targeted at ₹3,000–₹5,000 per delivered car during MVP, waived for initial pilot deliveries) invoiced only after verified vehicle delivery.",
          ],
        },
        {
          heading: "Platform posture & money handling",
          paragraphs: [
            "GroupDrive acts strictly as an aggregation and quote-comparison marketplace. All booking payments, vehicle invoicing, RTO registration, and warranty commitments stay directly between you and the authorised dealership.",
          ],
        },
      ]}
    />
  );
}
