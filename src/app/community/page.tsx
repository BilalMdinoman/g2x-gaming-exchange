import Link from "next/link";
import { ContentPage, Section, Bullets } from "@/components/ContentPage";

export const metadata = {
  title: "Community",
  description: "What G2X stands for, and how we keep the community trusted.",
};

export default function CommunityPage() {
  return (
    <ContentPage
      title="Community"
      subtitle="G2X is built on trust between real players. Here's how we keep it that way."
    >
      <Section title="What we're building">
        <p>
          G2X is a place where players can buy, sell and trade gaming accounts
          and digital assets without getting scammed. Instead of risky DMs and
          &ldquo;pay first and hope&rdquo; deals, every trade on G2X is protected:
          payments are verified, accounts are delivered through the platform, and
          a real admin steps in when there&apos;s a dispute.
        </p>
      </Section>

      <Section title="How we keep it trusted">
        <Bullets
          items={[
            "Every listing is reviewed by an admin before it goes live.",
            "Payments are manually verified, no order is marked paid on a screenshot alone.",
            "Sellers build a public reputation through ratings and reviews from real completed sales.",
            "Verified badges are earned by sellers with a strong track record of completed trades.",
            "Disputes are handled fairly, with the buyer, seller and an admin all in one thread.",
          ]}
        />
      </Section>

      <Section title="Be a good member">
        <Bullets
          items={[
            "List honestly and describe accounts exactly as they are.",
            "Communicate respectfully, no harassment, threats or abuse.",
            "Keep deals on G2X so everyone stays protected.",
            "Report anything suspicious so we can keep the community safe.",
          ]}
        />
        <p>
          The full details live in our{" "}
          <Link href="/rules" className="text-brand-light underline">
            Marketplace Rules
          </Link>
          .
        </p>
      </Section>

      <Section title="Get started">
        <p>
          Ready to jump in? Browse the{" "}
          <Link href="/marketplace" className="text-brand-light underline">
            marketplace
          </Link>{" "}
          to find an account, or{" "}
          <Link href="/sell" className="text-brand-light underline">
            list your own
          </Link>{" "}
          to start selling. Need a hand? Our{" "}
          <Link href="/support" className="text-brand-light underline">
            Support
          </Link>{" "}
          page has you covered.
        </p>
      </Section>
    </ContentPage>
  );
}
