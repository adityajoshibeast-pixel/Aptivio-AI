import Link from "next/link";
import { CheckCircle2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const PILLARS = [
  "Signal over noise: designed around skill readiness rather than endless job-board scrolling.",
  "Age-range privacy by default: no exact birth dates required to get started.",
  "Built-in safeguards for 13–17 learners with guardian consent workflows.",
  "Transparent roadmap: clear distinction between live foundation tools and upcoming AI modules.",
];

export function WhyAptivioSection() {
  return (
    <section
      id="why-aptivio"
      className="border-y border-slate-200/70 bg-white py-20 sm:py-24"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#7557E8]">
            Why Aptivio AI
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#172554] sm:text-4xl">
            Designed like a modern career operating system
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Traditional portals treat your career like a keyword search.
            Aptivio AI treats your potential as an evolving system—helping you
            discover where you fit, develop what matters, and advance
            deliberately.
          </p>

          <ul className="mt-8 space-y-3.5">
            {PILLARS.map((point) => (
              <li key={point} className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#7557E8]" />
                <span className="text-sm leading-relaxed text-slate-700">
                  {point}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <Button variant="default" size="lg" asChild className="gap-2">
              <Link href="/signup">
                Create Your Free Account
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-2xl bg-[#172554] p-6 text-white shadow-elevated sm:p-10">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#38BDF8]">
              Our Core Philosophy
            </p>
            <blockquote className="mt-4 text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">
              &ldquo;Discover. Develop. Advance.&rdquo;
            </blockquote>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              Every interaction inside Aptivio AI is built to reduce career
              anxiety and replace guesswork with transparent, ethical, and
              human-centered intelligence.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-5 border-t border-white/10 pt-6 sm:grid-cols-3 sm:gap-4">
              <div>
                <p className="text-xl font-bold text-white">100%</p>
                <p className="mt-1 text-xs text-slate-300">
                  Privacy-conscious onboarding
                </p>
              </div>
              <div>
                <p className="text-xl font-bold text-[#38BDF8]">3-Step</p>
                <p className="mt-1 text-xs text-slate-300">
                  Structured career framework
                </p>
              </div>
              <div>
                <p className="text-xl font-bold text-[#7557E8] brightness-150">
                  Zero
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  Spam or dark patterns
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
