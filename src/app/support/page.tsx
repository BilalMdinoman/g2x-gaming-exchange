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
  {
    q: "How do I join a tournament?",
    a: (
      <>
        Open the{" "}
        <Link href="/arena" className="text-brand-light underline">G2X Arena</Link>,
        pick a tournament and tap Register while registration is open. Free
        tournaments confirm instantly. Paid ones ask for the entry fee by bank
        transfer plus a screenshot, then an admin confirms your spot. After that
        you get the tournament space with fixtures, standings and chat.
      </>
    ),
  },
  {
    q: "I submitted my match result but my stats didn't change.",
    a: (
      <>
        A submitted result isn&apos;t official until an admin confirms it (this
        prevents cheating). Once it&apos;s confirmed, the standings and your wins,
        losses, goals and profile stats update automatically.
      </>
    ),
  },
  {
    q: "How do posts, follows and messages work?",
    a: (
      <>
        In the{" "}
        <Link href="/community" className="text-brand-light underline">Community</Link>{" "}
        you can post text or one photo (one photo post per day), like, comment and
        follow players. You can privately{" "}
        <Link href="/messages" className="text-brand-light underline">message</Link>{" "}
        any player you follow, and block anyone you don&apos;t want to hear from.
      </>
    ),
  },
  {
    q: "How do I set up my gaming profile?",
    a: (
      <>
        New players complete their gaming profile first (name, username, photo,
        games and more). You can edit it any time under{" "}
        <Link href="/dashboard/settings" className="text-brand-light underline">Settings</Link>,
        and it shows on your public player profile along with your real
        competitive stats.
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
