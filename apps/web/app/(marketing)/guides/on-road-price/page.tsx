import { EditorialPage } from "@/components/layout/EditorialPage";

export default function OnRoadGuidePage() {
  return (
    <EditorialPage
      eyebrow="Buyer Education Guide"
      title="Understanding Maharashtra On-Road Car Prices in the Mumbai Region"
      lead="Why dealer quotes differ by tens of thousands of rupees on the exact same car — and how GroupDrive checks every line item."
      sections={[
        {
          heading: "1. Ex-Showroom Price",
          paragraphs: [
            "Set by the manufacturer (includes GST and compensation cess). Rarely differs across showrooms in the same city before dealer-level cash discounts or exchange bonuses.",
          ],
        },
        {
          heading: "2. Maharashtra Road Tax (RTO)",
          paragraphs: [
            "Calculated on the vehicle's ex-showroom bracket and fuel type for individual private registration under the Maharashtra Motor Vehicles Tax Act:",
          ],
          bullets: [
            "Petrol & Hybrid: 11% (up to ₹10 lakh), 12% (₹10 lakh–₹20 lakh), 13% (above ₹20 lakh).",
            "Diesel: 13% (up to ₹10 lakh), 14% (₹10 lakh–₹20 lakh), 15% (above ₹20 lakh).",
            "CNG / LPG: 8% (up to ₹10 lakh), 9% (₹10 lakh–₹20 lakh), 10% (above ₹20 lakh) per the FY2025-26 +1% revision.",
            "Electric Vehicles (EVs): 0% road-tax exemption under Maharashtra EV Policy.",
          ],
        },
        {
          heading: "3. Section 206C(1F) TCS (1%)",
          paragraphs: [
            "Mandatory 1% Tax Collected at Source applies whenever ex-showroom exceeds ₹10,00,000. It is not an extra cost — dealers deposit it against your PAN so you claim full credit in your income tax return.",
          ],
        },
        {
          heading: "4. Handling / Logistics & Accessories Padding",
          paragraphs: [
            "Showrooms frequently bundle optional handling charges or overpriced mat/coating kits into lump-sum on-road quotes. GroupDrive caps handling fees strictly and forces every accessory to be listed separately.",
          ],
        },
      ]}
      cta={{ label: "Compare Models Using On-Road Slider", href: "/cars" }}
    />
  );
}
