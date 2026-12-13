import { EditorialPage } from "@/components/layout/EditorialPage";

export default function VerificationPolicyPage() {
  return (
    <EditorialPage
      eyebrow="Verification Standards"
      title="How GroupDrive Verifies Dealerships, Buyers, and Delivery Outcomes"
      lead="Every participant on GroupDrive passes structured identity and authorisation checks before placing commitments or sealed bids."
      sections={[
        {
          heading: "Dealership onboarding requirements",
          paragraphs: [
            "No broker, multi-brand reseller, or unverified third party is permitted to bid on pools.",
          ],
          bullets: [
            "Valid 15-character GSTIN matching the dealership's registered legal entity.",
            "Official OEM brand authorisation letter uploaded via private storage.",
            "Showroom street address in the Mumbai Metropolitan Region and a direct operations verification call.",
            "Mandatory 2FA readiness before receiving awarded buyer records.",
          ],
        },
        {
          heading: "Buyer intent verification",
          paragraphs: [
            "Buyers authenticate with +91 Indian mobile OTP (five attempts per hour limit, 5-minute expiry, Turnstile bot defense) and hold at most one active pool spot per car model.",
          ],
        },
        {
          heading: "Post-delivery verification & dispute triage",
          paragraphs: [
            "Buyers upload delivery proof inside the portal to mark a cohort fulfilled. Reported fee discrepancies are triaged by ops within 48 hours and logged against dealership scorecards.",
          ],
        },
      ]}
    />
  );
}
