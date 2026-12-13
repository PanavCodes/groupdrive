import { EditorialPage } from "@/components/layout/EditorialPage";

export default function TrustSafetyPage() {
  return (
    <EditorialPage
      eyebrow="Trust Architecture"
      title="Built Around Zero Number Leaks and Zero Surprise Fees"
      lead="Group buying fails in India when buyer numbers end up in public WhatsApp chats or winning dealers load hidden charges at delivery."
      sections={[
        {
          heading: "Why we banned WhatsApp groups for buyer pools",
          paragraphs: [
            "Placing 15 car buyers into a WhatsApp group exposes every participant's mobile number to competitors, unaffiliated brokers, and automated scrapers. GroupDrive hosts every pool inside the app with anonymised handles and uses 1:1 verified messages only.",
          ],
        },
        {
          heading: "Single audited reveal gate",
          paragraphs: [
            "Buyer mobile numbers are stored with AES-256-GCM encryption and HMAC lookup keys. Even after a pool is awarded, dealers cannot access your contact until you confirm a specific showroom offer and choose masked calling or consented direct callback.",
          ],
        },
        {
          heading: "Honeytoken leak detection & penalties",
          paragraphs: [
            "Every approved dealership receives unique virtual canary records inside their account audit surface. Unsolicited contact or data leaks to third parties trigger automatic alerts and dealership suspension.",
          ],
        },
      ]}
      cta={{ label: "Read Full Verification Policy", href: "/verification" }}
    />
  );
}
