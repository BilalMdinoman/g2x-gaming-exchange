import Link from "next/link";
import { ContentPage, Section } from "@/components/ContentPage";

export const metadata = {
  title: "Support",
  description: "Get help with orders, listings, payments and payouts on G2X.",
};

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "How do I buy an account safely?",
    a: (
      <>
        Place an order, pay with the bank details shown at checkout, then upload
        your proof of payment. A G2X admin verifies the payment, the seller
        delivers the account, and you confirm once it works. Your money is only
        released to the seller after you confirm.
      </>
    ),
  },
  {
    q: "I paid but my order still says awaiting review.",
    a: (
      <>
        Payments are checked manually by an admin, so there can be a short wait.
        Make sure you used your order reference as the transfer description. If
        it stays unverified for a long time, open the order and report the issue.
      </>
    ),
  },
  {
    q: "The account I received doesn't work. What do I do?",
    a: (
      <>
        Don&apos;t confirm receipt. Open the order and choose{" "}
        <span className="font-semibold text-white">Report a problem</span> to
        open a dispute. You, the seller and a G2X admin can then discuss it, and
        an admin will refund you or release the sale based on the evidence.
      </>
    ),
  },
  {
    q: "How and when do sellers get paid?",
    a: (
      <>
        After a buyer confirms receipt, the sale completes and you are owed the
        listing price. Add your bank details under{" "}
        <Link href="/dashboard/settings" className="text-brand-light underline">
          Settings
        </Link>
        , and G2X sends your payout by bank transfer. You can track your balance
        under Earnings.
      </>
    ),
  },
  {
    q: "Why was my listing rejected?",
    a: (
      <>
        Every listing is reviewed before going live. If it&apos;s rejected,
        you&apos;ll get a notification with the reason, usually an inaccurate
        detail or an unclear photo. You can edit and resubmit it.
      </>
    ),
  },
];

export default function SupportPage() {
  return (
    <ContentPage
      title="Support"
      subtitle="Answers to the most common questions, and how to reach a human when you need one."
    >
      <Section title="Frequently asked questions">
        <div className="space-y-3">
          {FAQ.map((item, i) => (
            <details key={i} className="card p-4">
              <summary className="cursor-pointer list-none font-semibold text-white">
                {item.q}
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{item.a}</p>
            </details>
          ))}
        </div>
      </Section>

      <Section title="Still need help?">
        <p>
          If your question isn&apos;t answered above, or you have a problem with a
          specific order, the fastest way to get help is from the order itself.
          Open it from your{" "}
          <Link href="/dashboard/purchases" className="text-brand-light underline">
            purchases
          </Link>{" "}
          or{" "}
          <Link href="/dashboard/sales" className="text-brand-light underline">
            sales
          </Link>{" "}
          and use the messages and dispute tools there.
        </p>
        <p>
          For anything else, email us at{" "}
          <a href="mailto:g2x.support@gmail.com" className="text-brand-light underline">
            g2x.support@gmail.com
          </a>{" "}
          and we&apos;ll get back to you as soon as we can.
        </p>
      </Section>
    </ContentPage>
  );
}
