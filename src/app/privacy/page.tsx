import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy (Draft) - Event Organization Platform",
  description: "Draft privacy policy describing how Event Organization Platform handles data.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PrivacyPage() {
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "privacy@example.com";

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
              This document is a technical draft outlining data handling practices in the codebase.
              It does not constitute formal legal advice.
            </p>
          </div>
        </div>

        <article className="prose prose-slate max-w-none rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Privacy Policy (Draft)</h1>
          <p className="text-sm text-slate-500">Last updated: October 2026</p>

          <section className="mt-6">
            <h2 className="text-xl font-semibold text-slate-800">1. Overview</h2>
            <p className="mt-2 text-slate-600 leading-relaxed">
              This platform provides event organization tools for organizers, teams, attendees, and guests.
              This draft policy explains the categories of data processed by the platform based strictly on
              the software’s current features and technical implementation.
            </p>
          </section>

          <section className="mt-6">
            <h2 className="text-xl font-semibold text-slate-800">2. Information We Collect and Process</h2>
            <ul className="mt-3 list-disc pl-5 space-y-2 text-slate-600">
              <li>
                <strong>Account Data:</strong> Name, email address, password hash, and optional profile
                details for registered platform users.
              </li>
              <li>
                <strong>Organizer Event Data:</strong> Event names, descriptions, schedules, budgets,
                task lists, vendor records, and venue locations created by event organizers.
              </li>
              <li>
                <strong>Guest and Ticket Buyer Data:</strong> Attendee names, email addresses, RSVP statuses,
                ticket allocations, and check-in timestamps recorded by organizers or submitted during registration.
              </li>
              <li>
                <strong>Form Answers:</strong> Responses provided by attendees or guests to custom organizer
                questionnaires and registration forms.
              </li>
              <li>
                <strong>Uploaded Files:</strong> Event banners, attachments, and organizer documents stored in
                the platform storage system.
              </li>
              <li>
                <strong>Session Cookies:</strong> HTTP cookies strictly required for secure user authentication,
                session management, and CSRF protection.
              </li>
              <li>
                <strong>Audit Logs and System Telemetry:</strong> Records of administrative actions, permission
                changes, and event modifications for accountability and security.
              </li>
            </ul>
          </section>

          <section className="mt-6">
            <h2 className="text-xl font-semibold text-slate-800">3. AI Co-Pilot Processing</h2>
            <p className="mt-2 text-slate-600 leading-relaxed">
              When an organizer opts to use AI assistance features (such as generating suggested tasks, schedules,
              or drafting event content), relevant event titles and descriptions are transmitted to the configured
              AI provider (e.g., Google Gemini or OpenAI). Organizers must review and explicitly accept every
              suggestion before it is added to an event plan. No attendee PII or financial accounts are sent to AI models.
            </p>
          </section>

          <section className="mt-6">
            <h2 className="text-xl font-semibold text-slate-800">4. Organizers as Data Controllers</h2>
            <p className="mt-2 text-slate-600 leading-relaxed">
              Organizers use this platform to manage their own events. In many cases, the organizer acts as the
              data controller for guest and attendee information entered into their events. Attendees should consult
              the respective event organizer for questions concerning event-specific guest lists and communications.
            </p>
          </section>

          <section className="mt-6">
            <h2 className="text-xl font-semibold text-slate-800">5. Data Retention and Contact</h2>
            <p className="mt-2 text-slate-600 leading-relaxed">
              Data is retained while accounts and events remain active. Organizers can delete events and associated records
              via platform settings. Inquiries regarding data processing can be directed to:{" "}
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
