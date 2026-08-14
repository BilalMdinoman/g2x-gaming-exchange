import { ContentPage, Section, Bullets } from "@/components/ContentPage";

export const metadata = {
  title: "Terms of Service",
  description: "The terms that govern your use of G2X.",
};

export default function TermsPage() {
  return (
    <ContentPage
      title="Terms of Service"
      subtitle="By creating an account or using G2X, you agree to these terms."
      updated="14 August 2026"
    >
      <Section title="1. About G2X">
        <p>
          G2X (&ldquo;the Gaming Exchange&rdquo;, &ldquo;we&rdquo;,
          &ldquo;us&rdquo;) is an online marketplace where users buy, sell and
          trade gaming accounts and digital gaming assets. G2X provides the
          platform and a manual payment-verification and dispute service. We are
          not a party to the trade itself, the contract of sale is between the
          buyer and the seller.
        </p>
      </Section>

      <Section title="2. Eligibility & accounts">
        <Bullets
          items={[
            "You must be at least 18 years old, or have the consent of a parent or guardian, to use G2X.",
            "You are responsible for the security of your account and for everything done through it.",
            "The information you give us (including your name and payout details) must be accurate.",
            "One person may act as both a buyer and a seller from the same account.",
          ]}
        />
      </Section>

      <Section title="3. Payments, fees & payouts">
        <Bullets
          items={[
            "All prices are in Nigerian Naira (₦). Payment is made by manual bank transfer using the instructions shown at checkout.",
            "The buyer pays the listing price plus a G2X service fee (commission). The exact fee is shown before you place an order.",
            "A payment is only treated as received after a G2X admin verifies it. Uploading a screenshot does not by itself confirm payment.",
            "After a sale completes, the seller is owed the listing price and G2X keeps the service fee. Payouts to sellers are made manually to the bank details saved in Settings.",
          ]}
        />
      </Section>

      <Section title="4. Delivery, confirmation & disputes">
        <Bullets
          items={[
            "Sellers must deliver only after payment is confirmed, and must hand over full working access to the account.",
            "Buyers should inspect the account promptly and either confirm receipt or report a problem.",
            "If a buyer reports a problem, the order enters a dispute. A G2X admin reviews the evidence and either refunds the buyer or releases the sale to the seller. That decision is final.",
          ]}
        />
      </Section>

      <Section title="5. Prohibited conduct">
        <p>
          You agree to follow our{" "}
          <a href="/rules" className="text-brand-light underline">
            Marketplace Rules
          </a>
          . In particular, you may not sell accounts you do not own, post
          misleading listings, take deals off-platform to dodge protection,
          reclaim a sold account, or commit payment fraud.
        </p>
      </Section>

      <Section title="6. Enforcement & suspension">
        <p>
          We may remove listings, hold or reverse payouts, cancel orders, and
          suspend or permanently ban accounts that break these terms or our
          rules, at our reasonable discretion.
        </p>
      </Section>

      <Section title="7. Disclaimers & liability">
        <Bullets
          items={[
            "G2X is provided on an “as is” basis. We work to keep trades safe but we do not guarantee the conduct of any buyer or seller.",
            "Selling or buying game accounts may violate the terms of service of the game publisher. You accept that risk yourself.",
            "To the fullest extent allowed by law, G2X is not liable for indirect or consequential losses beyond the value of the order in question.",
          ]}
        />
      </Section>

      <Section title="8. Changes & contact">
        <p>
          We may update these terms from time to time; the &ldquo;last
          updated&rdquo; date above will change when we do. Questions? Reach us
          through the{" "}
          <a href="/support" className="text-brand-light underline">
            Support
          </a>{" "}
          page.
        </p>
      </Section>
    </ContentPage>
  );
}
