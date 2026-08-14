import { ContentPage, Section, Bullets } from "@/components/ContentPage";

export const metadata = {
  title: "Privacy Policy",
  description: "How G2X collects, uses and protects your information.",
};

export default function PrivacyPage() {
  return (
    <ContentPage
      title="Privacy Policy"
      subtitle="This explains what we collect, why, and the choices you have."
      updated="14 August 2026"
    >
      <Section title="Information we collect">
        <Bullets
          items={[
            "Account details: your email, display name, username, country and optional profile photo and bio.",
            "Listing content: the titles, descriptions, prices, photos and videos you upload for the accounts you sell.",
            "Transaction data: your orders, payment proofs, deliveries, disputes and messages.",
            "Payout details: the bank name, account name and account number you save so we can pay you. These are kept private and are only visible to you and G2X admins.",
          ]}
        />
      </Section>

      <Section title="How we use it">
        <Bullets
          items={[
            "To run the marketplace: showing listings, processing orders, verifying payments and delivering accounts.",
            "To pay sellers and to resolve disputes fairly.",
            "To send you notifications about your listings, orders, payments and payouts.",
            "To keep G2X safe, detecting fraud, abuse and rule-breaking.",
          ]}
        />
      </Section>

      <Section title="What others can see">
        <Bullets
          items={[
            "Public: your display name, username, avatar, seller rating, review count and your active listings.",
            "Private: your email, bank and payout details, payment proofs, and the private handover details of a sale are never shown publicly.",
            "In a dispute, the buyer, seller and a G2X admin can see the messages and attachments in that dispute thread.",
          ]}
        />
      </Section>

      <Section title="How your data is stored">
        <p>
          G2X is built on Supabase, which hosts our database, authentication and
          file storage. Access is protected by row-level security so users can
          only reach the data they are allowed to see. Private files (like
          payment proofs) are stored in private buckets and shared only through
          short-lived secure links.
        </p>
      </Section>

      <Section title="Your choices">
        <Bullets
          items={[
            "You can edit your profile and payout details, or change your password, from Settings at any time.",
            "You can turn browser notifications on or off from your browser settings.",
            "You can request that we delete your account and personal data by contacting Support.",
          ]}
        />
      </Section>

      <Section title="Contact">
        <p>
          For any privacy question or a data-deletion request, reach us through
          the{" "}
          <a href="/support" className="text-brand-light underline">
            Support
          </a>{" "}
          page.
        </p>
      </Section>
    </ContentPage>
  );
}
