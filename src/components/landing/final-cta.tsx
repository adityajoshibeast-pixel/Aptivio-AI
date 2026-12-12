import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/landing/reveal";

export function FinalCta() {
  return (
    <section className="bg-[#F8FAFC] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal direction="zoom">
          <div className="relative overflow-hidden rounded-3xl border border-[#635BFF]/15 bg-gradient-to-br from-[#EEF2FF] via-white to-[#ECFEFF] px-6 py-14 text-center shadow-lift sm:px-12 sm:py-16">
            <div
              aria-hidden="true"
              className="orb-drift pointer-events-none absolute -left-16 -top-20 h-64 w-64 rounded-full bg-[#635BFF]/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="orb-drift pointer-events-none absolute -bottom-24 -right-10 h-64 w-64 rounded-full bg-[#06B6D4]/15 blur-3xl"
              style={{ animationDelay: "2.5s" }}
            />

            <div className="relative mx-auto max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#635BFF]/20 bg-white/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#4F46E5]">
                <Sparkles className="h-3.5 w-3.5" />
                Start today
              </span>

              <h2 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl lg:text-5xl">
                Your Next Opportunity Is Waiting.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600">
                Create your free account, explore opportunities that fit your goals and
                build the skills that move your career forward.
              </p>

              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Button size="lg" variant="brand" asChild className="gap-2">
                  <Link href="/signup">
                    Create Free Account
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link href="/dashboard/opportunities">Explore Opportunities</Link>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
