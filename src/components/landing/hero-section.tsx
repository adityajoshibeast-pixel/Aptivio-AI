import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Compass,
  GraduationCap,
  Sparkles,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/landing/reveal";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden">
      {/* Soft gradient wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(99,91,255,0.10),transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(6,182,212,0.10),transparent_50%)]"
      />
      {/* Animated parallax orbs */}
      <div
        aria-hidden="true"
        className="orb-drift pointer-events-none absolute -left-24 -top-32 h-[26rem] w-[26rem] rounded-full bg-[#635BFF]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="orb-drift pointer-events-none absolute -right-28 top-24 h-[22rem] w-[22rem] rounded-full bg-[#06B6D4]/15 blur-3xl"
        style={{ animationDelay: "3s" }}
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-28">
        <Reveal direction="left" className="lg:col-span-6">
          <Badge
            variant="brand"
            className="mb-5 gap-1.5 px-3 py-1 text-[11px] uppercase tracking-[0.16em]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI opportunity intelligence
          </Badge>

          <h1 className="font-hero text-[2.45rem] font-extrabold leading-[1.08] tracking-[-0.015em] text-[#0F172A] sm:text-5xl lg:text-[3.75rem]">
            Your Future Starts With the Right{" "}
            <span className="text-gradient-brand">Opportunity.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Aptivio AI helps students, graduates, professionals and career switchers
            discover jobs, internships, scholarships, competitions and learning
            opportunities — then prepare and apply with confidence.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button size="lg" variant="brand" asChild className="gap-2">
              <Link href="/signup">
                Get Started Free
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <a href="#opportunities">Explore Opportunities</a>
            </Button>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
            <li className="inline-flex items-center gap-1.5">
              <BadgeCheck className="h-4 w-4 text-[#635BFF]" />
              Free to get started
            </li>
            <li className="inline-flex items-center gap-1.5">
              <Compass className="h-4 w-4 text-[#06B6D4]" />
              Built for every career stage
            </li>
            <li className="inline-flex items-center gap-1.5">
              <Target className="h-4 w-4 text-[#635BFF]" />
              Privacy-first by design
            </li>
          </ul>
        </Reveal>

        <Reveal direction="right" delay={120} className="lg:col-span-6">
          <div className="relative mx-auto max-w-xl">
            <div
              aria-hidden="true"
              className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-[#EEF2FF] via-white to-[#ECFEFF] blur-xl"
            />

            <div className="relative grid gap-4 sm:grid-cols-2">
              {/* AI recommendation preview */}
              <div className="float-card rounded-2xl border border-slate-200/80 bg-white p-5 shadow-lift sm:col-span-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                    Career intelligence workspace
                  </p>
                  <Badge variant="outline" className="text-[10px]">
                    Live APIs
                  </Badge>
                </div>

                <div className="mt-4 flex items-start justify-between gap-4">
                  <div>
                    <p className="font-display text-base font-bold text-[#0F172A]">
                      Skill-based Opportunity Matching
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      India-first discovery · Approved sources &amp; official links
                    </p>
                  </div>
                  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-[#EEF2FF]">
                    <span className="font-display text-lg font-bold text-[#4F46E5]">6</span>
                    <span className="text-[9px] font-semibold uppercase tracking-wide text-[#635BFF]">
                      tracks
                    </span>
                  </div>
                </div>

                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full w-full rounded-full bg-gradient-to-r from-[#635BFF] to-[#06B6D4]" />
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {["React", "TypeScript", "Next.js"].map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Floating supporting cards */}
              <div className="float-card rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
                <div className="flex items-center gap-2 text-[#635BFF]">
                  <GraduationCap className="h-4 w-4" />
                  <span className="text-xs font-semibold text-[#0F172A]">Scholarships</span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                  Surface funding and learning grants that match your goals.
                </p>
              </div>

              <div className="float-card rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
                <div className="flex items-center gap-2 text-[#06B6D4]">
                  <Briefcase className="h-4 w-4" />
                  <span className="text-xs font-semibold text-[#0F172A]">Internships</span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                  Find early-career roles aligned to your current skills.
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
