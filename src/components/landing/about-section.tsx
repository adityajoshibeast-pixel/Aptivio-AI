import Link from "next/link";
import { ArrowRight, CheckCircle2, Sparkles, Target, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/landing/reveal";

const POINTS = [
  "AI-assisted discovery that surfaces relevant opportunities instead of endless scrolling.",
  "Structured career paths that show strengths, gaps and next learning steps.",
  "AI preparation tools for resumes, cover letters and interview practice.",
  "An application tracker that keeps deadlines and follow-ups in one place.",
];

export function AboutSection() {
  return (
    <section id="about" className="border-y border-slate-200/70 bg-white py-20 sm:py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <Reveal direction="left" className="lg:col-span-6">
          <span className="inline-flex items-center rounded-full border border-[#635BFF]/15 bg-[#EEF2FF] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#4F46E5]">
            About Aptivio AI
          </span>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
            A clearer path from potential to opportunity
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Aptivio AI brings opportunity discovery, career planning and application
            preparation into one calm workspace. Instead of treating your career like a
            keyword search, it helps you understand where you fit and what to do next.
          </p>

          <ul className="mt-8 space-y-3.5">
            {POINTS.map((point) => (
              <li key={point} className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#635BFF]" />
                <span className="text-sm leading-relaxed text-slate-700">{point}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <Button variant="brand" size="lg" asChild className="gap-2">
              <Link href="/signup">
                Create Your Free Account
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </Reveal>

        <Reveal direction="right" delay={100} className="lg:col-span-6">
          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-[#EEF2FF] via-white to-[#ECFEFF]"
            />
            <div className="relative rounded-2xl border border-slate-200/80 bg-white p-6 shadow-lift sm:p-7">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                  <Sparkles className="h-4 w-4 text-[#635BFF]" />
                  Your career cockpit
                </div>
                <Badge variant="outline" className="text-[10px]">
                  Preview
                </Badge>
              </div>

              <div className="mt-6 space-y-4">
                <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Target className="h-3.5 w-3.5 text-[#635BFF]" />
                      Profile completeness
                    </span>
                    <span className="font-semibold text-[#0F172A]">80%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                    <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-[#635BFF] to-[#06B6D4]" />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <TrendingUp className="h-3.5 w-3.5 text-[#06B6D4]" />
                      Career path readiness
                    </span>
                    <span className="font-semibold text-[#0F172A]">Sample</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                    <div className="h-full w-3/5 rounded-full bg-gradient-to-r from-[#06B6D4] to-[#635BFF]" />
                  </div>
                </div>

                <div className="rounded-xl border border-[#635BFF]/20 bg-[#EEF2FF] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4F46E5]">
                    Next best action
                  </p>
                  <p className="mt-1.5 text-sm font-medium leading-snug text-[#0F172A]">
                    Tailor your resume for a matched internship, then practice interview
                    questions.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
