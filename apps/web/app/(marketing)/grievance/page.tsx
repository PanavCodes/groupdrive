import { EditorialPage } from "@/components/layout/EditorialPage";

export default function GrievancePage() {
  return (
    <EditorialPage
      eyebrow="DPDP & E-Commerce Rules Redressal"
      title="Grievance Officer & Dispute Resolution"
      lead="Dedicated channel for privacy rights requests, dealer fee complaints, and urgent data incident reporting."
      sections={[
        {
          heading: "Grievance contact",
          paragraphs: [
            "Grievance & Data Protection Officer: Operations Lead, GroupDrive Marketplace (Mumbai, Maharashtra). Dedicated contact placeholder for pre-launch setup: grievance@groupdrive.example (replace with verified company domain mailbox prior to launch).",
          ],
        },
        {
          heading: "Resolution timelines",
          paragraphs: [
            "All buyer-reported hidden charges, unsolicited contact complaints, or DPDP erasure requests are acknowledged within 24 hours and triaged to resolution within 48 hours of submission.",
          ],
        },
        {
          heading: "Reporting a bait-and-switch quote or spam leak",
          paragraphs: [
            "Include your pool slug, bid dealer display name, and showroom quote screenshot or call time. Suspected contact leaks are cross-checked against dealer honeytoken records and reveal audit logs immediately.",
          ],
        },
      ]}
    />
  );
}
