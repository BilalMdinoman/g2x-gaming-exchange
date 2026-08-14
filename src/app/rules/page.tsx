import { ContentPage, Section, Bullets } from "@/components/ContentPage";

export const metadata = {
  title: "Marketplace Rules",
  description: "The rules every buyer and seller agrees to on G2X.",
};

export default function RulesPage() {
  return (
    <ContentPage
      title="Marketplace Rules"
      subtitle="These rules keep G2X safe for everyone. Breaking them can lead to a removed listing, a held payout, or a suspended account."
      updated="14 August 2026"
    >
      <Section title="How a trade works on G2X">
        <p>
          Every sale follows the same protected steps so nobody has to trust a
          stranger with their money or their account:
        </p>
        <Bullets
          items={[
            "The buyer places an order and pays using the manual bank transfer instructions shown at checkout.",
            "The buyer uploads proof of payment. A G2X admin verifies the money was actually received, a screenshot alone never marks an order as paid.",
            "Once payment is confirmed, the seller delivers the account details securely through the order page.",
            "The buyer confirms they received a working account. Only then is the sale complete and the seller becomes eligible for payout.",
            "If something goes wrong, the buyer opens a dispute and a G2X admin decides the outcome.",
          ]}
        />
      </Section>

      <Section title="What you may sell">
        <Bullets
          items={[
            "Gaming accounts and in-game assets that you personally own and have the right to sell.",
            "Accurate listings only, the game, rank, level, items and platform must match reality.",
            "Clear photos or video of the actual account you are selling.",
          ]}
        />
      </Section>

      <Section title="What is not allowed">
        <Bullets
          items={[
            "Selling accounts you do not own, or that were hacked, phished, stolen or bought with a stolen card.",
            "Fake, misleading or exaggerated listings, or using someone else's screenshots.",
            "Taking the deal off G2X to avoid buyer protection or fees. Off-platform deals have zero protection.",
            "Reclaiming, resetting or recovering an account after you have sold and delivered it.",
            "Chargebacks, payment fraud, or sharing false proof of payment.",
            "Harassment, threats, or abusive messages in disputes or anywhere on the platform.",
            "Anything illegal under Nigerian law.",
          ]}
        />
      </Section>

      <Section title="Seller responsibilities">
        <Bullets
          items={[
            "Only deliver after payment is confirmed by a G2X admin, never before.",
            "Hand over full, working access, including any linked email or recovery details needed to keep the account.",
            "Respond quickly if a buyer opens a dispute.",
            "Keep your bank and payout details in Settings accurate so you can be paid.",
          ]}
        />
      </Section>

      <Section title="Buyer responsibilities">
        <Bullets
          items={[
            "Pay the exact total shown and use your order reference as the transfer description.",
            "Check the account carefully as soon as it is delivered.",
            "Confirm receipt once the account works, or report a problem right away if it does not.",
            "Secure the account (change passwords and recovery details) immediately after a successful handover.",
          ]}
        />
      </Section>

      <Section title="Enforcement">
        <p>
          G2X may remove listings, hold payouts, reverse a sale, or suspend
          accounts that break these rules. Serious or repeated abuse can lead to a
          permanent ban. Our goal is simple: honest sellers get paid and honest
          buyers get what they paid for.
        </p>
      </Section>
    </ContentPage>
  );
}
