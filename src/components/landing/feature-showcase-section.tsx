import Link from "next/link";
import {
  ArrowRight,
  FileText,
  GraduationCap,
  MessagesSquare,
  PenLine,
  Route,
  Sparkles,
  SquareKanban,
  Wand2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SectionHeading } from "@/components/landing/section-heading";
import { Reveal } from "@/components/landing/reveal";
import { TiltCard } from "@/components/landing/tilt-card";

interface Feature {
  title: string;
  description: string;
  icon: LucideIcon;
  href: string;
  accent: string;
}

const FEATURES: Feature[] = [
  {
    title: "AI Opportunity Discovery",
    description:
      "Surface jobs, internships, scholarships and competitions that fit your profile instead of an endless feed.",
    icon: Sparkles,
    href: "/dashboard/opportunities",
    accent: "bg-[#EEF2FF] text-[#635BFF]",
  },
  {
    title: "Smart Career Paths",
    description:
      "Compare curated career paths, see required skills and understand where your strengths already line up.",
    icon: Route,
    href: "/dashboard?tab=career-paths",
    accent: "bg-[#ECFEFF] text-[#0891B2]",
  },
  {
    title: "Resume Studio",
    description:
      "Build and refine a professional resume with structured sections and AI-assisted wording.",
    icon: FileText,
    href: "/dashboard/resumes",
    accent: "bg-[#EEF2FF] text-[#635BFF]",
  },
  {
    title: "Cover Letter Studio",
    description:
      "Draft tailored cover letters for specific roles while keeping every claim accurate to your profile.",
    icon: PenLine,
    href: "/dashboard/cover-letters",
    accent: "bg-[#ECFEFF] text-[#0891B2]",
  },
  {
    title: "AI Interview Preparation",
    description:
      "Practice role-specific interview questions and review structured feedback before the real conversation.",
    icon: MessagesSquare,
    href: "/dashboard/interview-prep",
    accent: "bg-[#EEF2FF] text-[#635BFF]",
  },
  {
    title: "Application Tracker",
    description:
      "Keep applications, statuses and deadlines organized so no follow-up slips through.",
    icon: SquareKanban,
    href: "/dashboard/applications",
    accent: "bg-[#ECFEFF] text-[#0891B2]",
  },
  {
    title: "Personalized Recommendations",
    description:
      "Get suggestions shaped by your skills, interests and goals — with you in control of what to pursue.",
    icon: Wand2,
    href: "/dashboard",
    accent: "bg-[#EEF2FF] text-[#635BFF]",
  },
  {
    title: "Skill Development",
    description:
      "Identify gaps and follow focused learning directions that make your next application stronger.",
    icon: GraduationCap,
    href: "/skills",
    accent: "bg-[#ECFEFF] text-[#0891B2]",
  },
];

export function FeatureShowcaseSection() {
  return (
    <section id="features" className="bg-[#F8FAFC] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            kicker="Core features"
            title="Everything you need to move forward"
            description="A connected set of tools for discovering opportunities, preparing strong applications and tracking your progress."
          />
        </Reveal>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {FEATURES.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <Reveal key={feature.title} delay={index * 50} className="h-full">
                <TiltCard className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft hover:border-[#635BFF]/30 hover:shadow-lift">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${feature.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-display text-base font-bold text-[#0F172A]">
                    {feature.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                  <Link
                    href={feature.href}
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#635BFF] transition-colors hover:text-[#4338CA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40 focus-visible:ring-offset-2"
                  >
                    Open
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </TiltCard>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
