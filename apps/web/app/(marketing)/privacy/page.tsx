import { EditorialPage } from "@/components/layout/EditorialPage";

export default function PrivacyPage() {
  return (
    <EditorialPage
      eyebrow="DPDP Act 2023 Aligned"
      title="Privacy Notice"
      lead="How GroupDrive collects, minimises, encrypts, and deletes personal data."
      noteBanner="Draft notice aligned to India's Digital Personal Data Protection Act 2023; subject to counsel review before public commercial launch."
      sections={[
        {
          heading: "Data minimisation",
          paragraphs: [
            "For buyers in MVP we collect only full name (displayed publicly as first name + initial), +91 mobile number (AES-256-GCM encrypted with HMAC lookup key), city, and optional email. No Aadhaar/PAN documents are collected from buyers in MVP.",
          ],
        },
        {
          heading: "Purpose limitation & granular consent",
          paragraphs: [
            "Every consent grant (OTP signup, masked call bridge, or direct dealership callback) is logged immutably in our consents ledger with timestamp, purpose, and policy version.",
          ],
        },
        {
          heading: "Your rights: export, correction, and deletion",
          paragraphs: [
            "Authenticated users can request full data export or account deletion directly inside their Dashboard or by contacting our Grievance Officer. Non-statutory PII is erased or anonymised within our SLA, while statutory tax invoices retain legally mandated records only.",
          ],
        },
      ]}
      cta={{ label: "Open Dashboard Privacy Controls", href: "/dashboard" }}
    />
  );
}
