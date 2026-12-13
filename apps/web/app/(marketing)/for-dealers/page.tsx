import { EditorialPage } from "@/components/layout/EditorialPage";

export default function ForDealersPage() {
  return (
    <EditorialPage
      eyebrow="For Authorised Showrooms · Mumbai Metropolitan Region"
      title="Close Volume Cohorts Without Per-Lead Spend"
      lead="Respond to pre-verified city buyer pools with one sealed quote, and pay a flat success fee only when cars are delivered."
      sections={[
        {
          heading: "What dealers receive before bidding",
          paragraphs: [
            "Once approved via GSTIN and OEM authorisation checks, you see open and bidding pools only in your city and represented brands. Each pool exposes verified buyer counts, preferred trim mix, colour trends, and trade-in/finance interest without exposing member identities prematurely.",
          ],
        },
        {
          heading: "Sealed bidding rules",
          paragraphs: [
            "Competing showrooms never see your bid pricing during the bidding window. You can submit monotonic volume discount tiers (such as 3+, 5+, and 10+ buyers), update terms before the 72-hour deadline closes, and win on total value.",
          ],
          bullets: [
            "Clear itemisation across Ex-Showroom, RTO, Insurance, TCS, Handling, FASTag, and accessories.",
            "Mandatory no-hidden-charges attestation protects reputable showrooms from race-to-the-bottom bait-and-switch competitors.",
          ],
        },
        {
          heading: "Contact & compliance",
          paragraphs: [
            "Only buyers who explicitly confirm your awarded quote and grant per-dealer DPDP consent unlock inside your portal — either via GroupDrive's masked call bridge or direct callback. Automated canary honeytokens guard against unauthorized data export.",
          ],
        },
      ]}
      cta={{ label: "Apply as Authorised Dealer", href: "/dealer/apply" }}
    />
  );
}
