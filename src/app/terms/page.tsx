import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms of Service (Draft) - Event Organization Platform",
  description: "Draft terms of service governing usage of Event Organization Platform.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function TermsPage() {
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "legal@example.com";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Legal Draft
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Warning Banner */}
        <div
          role="alert"
          className="mb-8 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-sm"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="text-sm">
            <p className="font-semibold">
              Draft: must be reviewed by a qualified professional before launch
            </p>
            <p className="mt-1 text-amber-800">
              This document is a technical draft outlining service rules and duties.
              It does not constitute formal legal advice.
            </p>
          </div>
        </div>

        <article className="prose prose-slate max-w-none rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Terms of Service (Draft)</h1>
          <p className="text-sm text-slate-500">Last updated: October 2026</p>

          <section className="mt-6">
            <h2 className="text-xl font-semibold text-slate-800">1. Acceptance of Terms</h2>
            <p className="mt-2 text-slate-600 leading-relaxed">
              By registering for or using this Event Organization Platform, you agree to these Terms. If you
              are using the platform on behalf of an organization or business, you represent that you have authority
              to bind that entity.
            </p>
          </section>

          <section className="mt-6">
            <h2 className="text-xl font-semibold text-slate-800">2. Current Product Capabilities & Honest Disclosures</h2>
            <ul className="mt-3 list-disc pl-5 space-y-2 text-slate-600">
              <li>
                <strong>Ticketing & Payments:</strong> Free ticketing and ticket allocation with QR check-in are
                currently active. Online ticket payment processing is not live (free ticketing now, online payments coming soon).
              </li>
              <li>
                <strong>Vendors:</strong> The platform offers internal vendor tracking, budgeting, and status management
                for event organizers. A dedicated vendor portal and public marketplace do not exist today (planned for future releases).
              </li>
              <li>
                <strong>AI Suggestions:</strong> Artificial intelligence features provide automated draft recommendations.
                AI does not create or publish items automatically; organizers must manually review, edit, and confirm all suggestions.
              </li>
            </ul>
          </section>

          <section className="mt-6">
            <h2 className="text-xl font-semibold text-slate-800">3. Organizer Responsibilities</h2>
            <p className="mt-2 text-slate-600 leading-relaxed">
              Organizers are solely responsible for:
            </p>
            <ul className="mt-2 list-disc pl-5 space-y-1 text-slate-600">
              <li>The accuracy and legality of all content, dates, and event descriptions posted.</li>
              <li>Honoring commitments made to guests, ticket holders, and external vendors.</li>
              <li>
                Obtaining appropriate consent and providing transparent notice to guests regarding the collection of their
                personal data and form responses.
              </li>
              <li>Maintaining the confidentiality of their account credentials and team access tokens.</li>
            </ul>
          </section>

          <section className="mt-6">
            <h2 className="text-xl font-semibold text-slate-800">4. Prohibited Uses</h2>
            <p className="mt-2 text-slate-600 leading-relaxed">
              Users may not use the platform to conduct fraudulent activities, distribute unsolicited spam invitations,
              infringe on intellectual property, host illegal events, or attempt unauthorized penetration testing of system infrastructure.
            </p>
          </section>

          <section className="mt-6">
            <h2 className="text-xl font-semibold text-slate-800">5. Contact and Inquiries</h2>
            <p className="mt-2 text-slate-600 leading-relaxed">
              Questions regarding these draft terms can be submitted to:{" "}
              <a href={`mailto:${contactEmail}`} className="text-indigo-600 underline">
                {contactEmail}
              </a>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
