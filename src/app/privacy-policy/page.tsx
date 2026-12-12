import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/legal/public-page-shell";

export const metadata: Metadata = {
  title: "Privacy Policy | Aptivio AI",
  description:
    "How Aptivio AI collects, uses, stores, and handles information based on the current platform implementation.",
};

export default function PrivacyPolicyPage() {
  return (
    <PublicPageShell>
      <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7557E8]">
            Legal
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#172554] sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Last updated: December 12, 2026
          </p>
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
            This policy reflects the current technical implementation of Aptivio AI. Items such as
            official operator/legal entity name, postal address, designated privacy contact email,
            and jurisdiction-specific compliance statements (for example, GDPR or India&apos;s DPDP Act)
            require confirmation by the platform owner before commercial launch.
          </p>
        </header>

        <div className="mt-8 space-y-8 text-sm leading-7 text-slate-700">
          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">1. Account Information &amp; Authentication</h2>
            <p>
              Aptivio AI uses <strong>Firebase Authentication</strong> (Google) to create accounts,
              sign users in (email/password or Google sign-in), send password-reset and
              email-verification messages, and verify session tokens on server-side API requests.
              We receive identifiers such as your Firebase user ID (`uid`), email address, display
              name, and email verification status.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">2. Profile, Skills &amp; Career Details</h2>
            <p>
              Information you save in My Profile and My Skills—such as full name, country, city,
              optional phone number, age range, headline, website/LinkedIn/GitHub links, education,
              work experience, projects, certifications, achievements, languages, and skills—is
              stored in our <strong>Supabase PostgreSQL</strong> database associated with your
              Firebase user ID.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">3. Profile Photographs &amp; Cloud Storage</h2>
            <p>
              When profile picture storage is enabled in Supabase, uploaded JPEG, PNG, or WebP
              images (maximum 5 MB) are validated by file signature and stored in a private Supabase
              Storage bucket (`profile-avatars`) under non-guessable, owner-scoped object paths.
              Images are served through short-lived signed URLs and are only embedded in exported
              resumes when you explicitly toggle <em>Include profile picture in resume</em> ON.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">4. Resumes, Cover Letters &amp; Interview Preparation</h2>
            <p>
              Resumes, cover letters, interview preparation sessions, practice questions, answers,
              and AI evaluations that you create are stored in Supabase PostgreSQL tied to your
              account so you can edit, export, or delete them later.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">5. AI Processing (Groq)</h2>
            <p>
              AI-powered features—including the Floating AI Assistant, Resume Studio AI helpers,
              Cover Letter generation, and Interview Preparation feedback—send prompts to{" "}
              <strong>Groq</strong> from our server-side API routes. AI Assistant chat conversations
              and messages are stored in Supabase PostgreSQL so your history persists across
              sessions. In Resume Studio generation and ATS analysis, the application explicitly
              strips direct personal identifiers (such as full name, email, phone, and links) before
              sending structured content to the AI model. Do not enter passwords, financial details,
              or unnecessary sensitive personal information into AI prompts.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">6. Opportunity Radar &amp; External Providers</h2>
            <p>
              Opportunity Radar displays listings from approved external providers (such as Jobicy
              and Himalayas) and link-out directories to official portals across six categories: Jobs,
              Internships, Apprenticeships, Scholarships, Competitions, and Learning &amp;
              Certifications. When you click an external link or apply on a third-party website,
              that destination&apos;s own privacy policy governs your data.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">7. Application Tracking, Saved Items &amp; Notifications</h2>
            <p>
              Applications you track, timeline events, saved opportunities, notification
              preferences, and in-app reminders are stored in Supabase PostgreSQL. Reminder
              processing runs inside the database to generate in-app notifications for upcoming
              follow-ups and deadlines. Support requests submitted through the{" "}
              <Link href="/support" className="font-medium text-[#7557E8] hover:underline">
                Support page
              </Link>{" "}
              are delivered via <strong>Resend</strong> to the platform&apos;s configured support
              inbox with your email set as the reply-to address.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">8. Cookies, Sessions &amp; Tokens</h2>
            <p>
              Firebase Authentication manages client session persistence (using browser storage and
              Firebase SDK tokens) and sends ID tokens in authorization headers to our server APIs.
              When optional third-party OAuth integrations are active, short-lived `HttpOnly`
              cookies are used for CSRF/state binding during the authorization callback.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">9. Third-Party Infrastructure</h2>
            <p>Depending on enabled features, Aptivio AI relies on the following third-party services:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li><strong>Firebase (Google):</strong> Authentication and session verification.</li>
              <li><strong>Supabase:</strong> PostgreSQL database and private file storage.</li>
              <li><strong>Groq:</strong> Large language model inference for AI features.</li>
              <li><strong>Resend:</strong> Transactional email delivery for support requests.</li>
              <li><strong>Jobicy &amp; Himalayas:</strong> External opportunity listing feeds.</li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">10. Security Measures &amp; Limitations</h2>
            <p>
              Server-side API routes verify Firebase ID tokens and scope database queries to the
              authenticated user. Supabase Row Level Security (RLS) is enabled across application
              tables, and the Supabase service-role key is used only on the server. Where optional
              Canva OAuth tokens are stored, they are encrypted using server-side AES-256-GCM.
              However, no online service can guarantee absolute security, and you are responsible
              for keeping your account credentials secure.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">11. Data Retention, Deletion &amp; Your Rights</h2>
            <p>
              Your profile, skills, resumes, cover letters, interview sessions, tracked applications,
              saved opportunities, notifications, and chat history remain stored until you delete
              individual items inside the workspace or request account/data deletion via our{" "}
              <Link href="/support" className="font-medium text-[#7557E8] hover:underline">
                Support form
              </Link>
              . Automated self-service full-account deletion is not yet available in the current
              release. Owner confirmation is required for formal retention schedules and statutory
              data-subject request procedures.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">12. Children&apos;s &amp; Teenagers&apos; Privacy</h2>
            <p>
              During signup, users select an age range. If the <strong>13–17</strong> range is
              selected, the signup form requires checking a guardian-consent confirmation box
              before submitting and marks the workspace with a Student Safety Mode indicator.
              However, in the current implementation, guardian consent is collected as a client-side
              attestation only—it is not yet persisted to the database or independently verified
              with a parent or guardian.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#172554]">13. Contact for Privacy Questions</h2>
            <p>
              For privacy questions, data access requests, or deletion requests, please reach out
              through the{" "}
              <Link href="/support" className="font-medium text-[#7557E8] hover:underline">
                Aptivio AI Support page
              </Link>
              . An official operator postal address and dedicated privacy email address are pending
              owner confirmation.
            </p>
          </section>
        </div>
      </article>
    </PublicPageShell>
  );
}
