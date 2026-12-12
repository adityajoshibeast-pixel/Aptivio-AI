"use client";

import { useEffect, useRef, useState } from "react";
import {
  Compass,
  ListChecks,
  Sparkles,
  TrendingUp,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/landing/section-heading";
import { Reveal } from "@/components/landing/reveal";

interface Step {
  title: string;
  description: string;
  icon: LucideIcon;
}

const STEPS: Step[] = [
  {
    title: "Create your profile",
    description:
      "Set up a structured career profile with your location, stage and goals — without unnecessary personal data.",
    icon: UserRound,
  },
  {
    title: "Add your skills and interests",
    description:
      "Capture technical and transferable strengths so recommendations reflect what you can actually do today.",
    icon: ListChecks,
  },
  {
    title: "Discover matching opportunities",
    description:
      "Explore jobs, internships, scholarships and competitions filtered toward your profile and goals.",
    icon: Compass,
  },
  {
    title: "Prepare with AI tools",
    description:
      "Strengthen your resume, tailor a cover letter and rehearse role-specific interview questions.",
    icon: Sparkles,
  },
  {
    title: "Track your career progress",
    description:
      "Manage applications, follow up on deadlines and keep moving toward the next milestone.",
    icon: TrendingUp,
  },
];

export function HowItWorksSection() {
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);
  const activeStep = STEPS[active];
  const ActiveStepIcon = activeStep.icon;

  useEffect(() => {
    const container = listRef.current;
    if (!container) return;
    if (typeof IntersectionObserver === "undefined") return;

    const nodes = Array.from(
      container.querySelectorAll<HTMLElement>("[data-step]")
    );

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = Number((entry.target as HTMLElement).dataset.step);
          if (!Number.isNaN(index)) setActive(index);
        }
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: 0 }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return (
    <section id="how-it-works" className="border-y border-slate-200/70 bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            kicker="How it works"
            title="Five steps from first profile to real progress"
            description="A guided path that keeps each stage focused, so every learning hour and application counts."
          />
        </Reveal>

        <div className="mt-14 grid gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Sticky story panel */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-6 shadow-soft sm:p-8">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                    Step {String(active + 1).padStart(2, "0")} / 05
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#635BFF] shadow-xs">
                    <ActiveStepIcon className="h-5 w-5" />
                  </span>
                </div>

                <h3 className="mt-5 font-display text-2xl font-bold tracking-tight text-[#0F172A]">
                  {activeStep.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {activeStep.description}
                </p>

                <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#635BFF] to-[#06B6D4] transition-[width] duration-500 ease-out"
                    style={{ width: `${((active + 1) / STEPS.length) * 100}%` }}
                  />
                </div>

                <ol className="mt-6 space-y-2">
                  {STEPS.map((step, index) => (
                    <li
                      key={step.title}
                      className={cn(
                        "flex items-center gap-2 text-xs font-medium transition-colors",
                        index === active ? "text-[#0F172A]" : "text-slate-400"
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          index === active ? "bg-[#635BFF]" : "bg-slate-300"
                        )}
                      />
                      {step.title}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>

          {/* Step cards */}
          <div ref={listRef} className="space-y-5 lg:col-span-7">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              const isActive = index === active;
              return (
                <div
                  key={step.title}
                  data-step={index}
                  className={cn(
                    "rounded-2xl border bg-white p-6 transition-all duration-300 sm:p-7",
                    isActive
                      ? "border-[#635BFF]/40 shadow-lift ring-1 ring-[#635BFF]/10"
                      : "border-slate-200/80 shadow-soft"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
                        isActive
                          ? "bg-[#635BFF] text-white"
                          : "bg-[#EEF2FF] text-[#635BFF]"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                        Step {String(index + 1).padStart(2, "0")}
                      </span>
                      <h3 className="font-display text-lg font-bold text-[#0F172A]">
                        {step.title}
                      </h3>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {step.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
