"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Compass,
  FileText,
  Send,
  TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SectionHeading } from "@/components/landing/section-heading";
import { Reveal } from "@/components/landing/reveal";

interface Stage {
  title: string;
  description: string;
  icon: LucideIcon;
}

const STAGES: Stage[] = [
  {
    title: "Discover",
    description:
      "Explore jobs, internships, scholarships, apprenticeships and competitions in one place.",
    icon: Compass,
  },
  {
    title: "Learn",
    description:
      "Close skill gaps with focused learning directions tied to the paths you care about.",
    icon: BookOpen,
  },
  {
    title: "Prepare",
    description:
      "Build a resume, tailor cover letters and rehearse interviews with AI support.",
    icon: FileText,
  },
  {
    title: "Apply",
    description:
      "Move from shortlist to application with clear next steps and organized deadlines.",
    icon: Send,
  },
  {
    title: "Grow",
    description:
      "Track progress, follow up deliberately and keep advancing toward your goals.",
    icon: TrendingUp,
  },
];

export function GrowthTimeline() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const update = () => {
      timer = null;
      const node = containerRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const viewportAnchor = window.innerHeight * 0.72;
      const denominator = Math.max(rect.height, 1);
      const next = ((viewportAnchor - rect.top) / denominator) * 100;
      setProgress(Math.min(100, Math.max(0, next)));
    };

    // setTimeout (not rAF) so the rail still fills in throttled tabs.
    const onScroll = () => {
      if (timer === null) timer = setTimeout(update, 60);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (timer !== null) clearTimeout(timer);
    };
  }, []);

  return (
    <section id="timeline" className="bg-[#F8FAFC] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            kicker="Career growth timeline"
            title="Discover. Learn. Prepare. Apply. Grow."
            description="A simple journey from first exploration to steady career progress."
          />
        </Reveal>

        <div ref={containerRef} className="relative mx-auto mt-14 max-w-3xl pl-10 sm:pl-14">
          {/* Rail */}
          <div
            aria-hidden="true"
            className="absolute bottom-0 left-3 top-0 w-1 overflow-hidden rounded-full bg-slate-200/80 sm:left-5"
          >
            <div
              className="w-full bg-gradient-to-b from-[#635BFF] via-[#4F46E5] to-[#06B6D4] transition-[height] duration-200 ease-out"
              style={{ height: `${progress}%` }}
            />
          </div>

          <div className="space-y-6">
            {STAGES.map((stage, index) => {
              const Icon = stage.icon;
              return (
                <Reveal key={stage.title} delay={index * 60} direction="right">
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-10 top-6 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#635BFF] text-white shadow-sm sm:-left-14"
                    >
                      <Icon className="h-3 w-3" />
                    </span>
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-[#635BFF]/30 hover:shadow-lift sm:p-6">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display text-lg font-bold text-[#0F172A]">
                          {stage.title}
                        </h3>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                          Stage {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {stage.description}
                      </p>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
