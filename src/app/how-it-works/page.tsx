import Link from "next/link";
import { ContentPage, Section } from "@/components/ContentPage";
import { Icon, type IconName } from "@/components/Icon";

export const metadata = {
  title: "How It Works",
  description: "How buying and selling gaming accounts works on G2X.",
};

const BUYER_STEPS: { icon: IconName; title: string; body: string }[] = [
  { icon: "search", title: "Find an account", body: "Browse the marketplace and open a listing to see photos, details and the seller's rating." },
  { icon: "bag", title: "Place your order", body: "Click Buy Now. You'll see the price, the G2X fee and your total before you commit." },
  { icon: "card", title: "Pay & upload proof", body: "Transfer the total to the bank details shown, using your order reference, then upload your proof of payment." },
  { icon: "shield", title: "Admin verifies payment", body: "A G2X admin confirms the money was received. A screenshot alone never marks an order as paid." },
  { icon: "gamepad", title: "Receive the account", body: "The seller delivers the account details securely through the order page." },
  { icon: "check", title: "Confirm & enjoy", body: "Check it works and confirm receipt. Only then is the sale complete, and you're protected until you do." },
];

const SELLER_STEPS: { icon: IconName; title: string; body: string }[] = [
  { icon: "tag", title: "Create a listing", body: "Add your account with clear photos or video, honest details and your price. You'll see exactly what you earn after fees." },
  { icon: "verified", title: "Get approved", body: "Every listing is reviewed before going live. You'll be notified when it's approved." },
  { icon: "coin", title: "Receive an order", body: "When a buyer pays and an admin verifies it, you're notified to deliver." },
  { icon: "gamepad", title: "Deliver securely", body: "Hand over full working access through the order page, only after payment is confirmed." },
  { icon: "star", title: "Get paid & reviewed", body: "Once the buyer confirms, you're owed the price. Add your bank details and G2X pays you, and the buyer can leave a review." },
];

function StepGrid({ steps }: { steps: { icon: IconName; title: string; body: string }[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {steps.map((s, i) => (
        <div key={i} className="card p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/15 text-brand-light">
              <Icon name={s.icon} size={20} />
            </span>
            <span className="text-xs font-bold text-slate-500">STEP {i + 1}</span>
          </div>
          <h3 className="mt-3 font-semibold text-white">{s.title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-slate-400">{s.body}</p>
        </div>
      ))}
    </div>
  );
}

export default function HowItWorksPage() {
  return (
    <ContentPage
      title="How It Works"
      subtitle="G2X protects both sides of every trade. Here's the full journey for buyers and sellers."
    >
      <Section title="Buying an account">
        <StepGrid steps={BUYER_STEPS} />
      </Section>

      <Section title="Selling an account">
        <StepGrid steps={SELLER_STEPS} />
      </Section>

      <Section title="If something goes wrong">
        <p>
          If a delivered account isn&apos;t as described or doesn&apos;t work, the
          buyer opens a dispute instead of confirming. The buyer, seller and a
          G2X admin discuss it in one thread, with photos and voice notes if
          needed, and the admin either refunds the buyer or releases the sale to
          the seller. Nobody is left in the dark.
        </p>
      </Section>

      <Section title="Ready to start?">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/marketplace" className="btn-primary px-6 py-3">
            Browse Marketplace
          </Link>
          <Link href="/sell" className="btn-secondary px-6 py-3">
            Sell an Account
          </Link>
        </div>
      </Section>
    </ContentPage>
  );
}
