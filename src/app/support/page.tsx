import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy, ShieldCheck } from "lucide-react";
import { PublicPageShell } from "@/components/legal/public-page-shell";
import { SupportForm } from "@/components/support/support-form";

export const metadata: Metadata = {
  title: "Support | Aptivio AI",
  description: "Contact Aptivio AI support for account, Resume Studio, AI Assistant, or technical questions.",
};

export default function SupportPage() {
  return (
    <PublicPageShell>
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <header className="mb-8 space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#7557E8]/20 bg-[#F4F1FE] px-3 py-1 text-xs font-semibold text-[#7557E8]">
            <LifeBuoy className="h-3.5 w-3.5" />
            Support
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[#172554] sm:text-4xl">
            How can we help?
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
            Send us a message about your account, Resume Studio, AI Assistant, Opportunity Radar,
            or a technical issue. We will reply directly to the email address you provide.
          </p>
        </header>

        <SupportForm />

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            Messages are sent securely over HTTPS and rate-limited to prevent spam.
          </span>
          <div className="flex items-center gap-3">
            <Link href="/privacy-policy" className="font-medium text-[#7557E8] hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="font-medium text-[#7557E8] hover:underline">
              Terms
            </Link>
          </div>
        </div>
      </section>
    </PublicPageShell>
  );
}
