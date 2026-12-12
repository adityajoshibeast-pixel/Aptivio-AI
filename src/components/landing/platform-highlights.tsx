import Link from "next/link";
import {
  ArrowUpRight,
  Award,
  BriefcaseBusiness,
  GraduationCap,
  Hammer,
  Laptop,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SectionHeading } from "@/components/landing/section-heading";
import { Reveal } from "@/components/landing/reveal";

interface CategoryHighlight {
  title: string;
  badge: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  tags: string[];
}

const CATEGORY_HIGHLIGHTS: CategoryHighlight[] = [
  {
    title: "Jobs",
    badge: "Full-time & Part-time",
    description: "Discover active full-time and part-time roles from approved sources and official portals.",
    icon: BriefcaseBusiness,
    tags: ["Remote", "Hybrid", "On-site"],
  },
  {
    title: "Internships",
    badge: "Students & Freshers",
    description: "Explore structured internship pathways to gain practical experience across industries.",
    icon: Laptop,
    tags: ["Engineering", "Design", "Analytics"],
  },
  {
    title: "Apprenticeships",
    badge: "Hands-on Training",
    description: "Find official apprenticeship and skill-building programs focused on real workplace training.",
    icon: Hammer,
    tags: ["Skill-based", "Official Portals"],
  },
  {
    title: "Scholarships",
    badge: "Education Funding",
    description: "Browse official scholarship schemes and educational funding opportunities in one place.",
    icon: GraduationCap,
    tags: ["Merit", "Need-based"],
  },
  {
    title: "Competitions",
    badge: "Challenges",
    description: "Stay up to date with public challenges, hackathons, and innovation contests.",
    icon: Trophy,
    tags: ["Hackathons", "Public Challenges"],
  },
  {
    title: "Learning & Certifications",
    badge: "Upskilling",
    description: "Explore trusted learning pathways and verified certification programs to close skill gaps.",
    icon: Award,
    tags: ["SWAYAM", "NPTEL", "Free Courses"],
  },
];

export function PlatformHighlights() {
  return (
    <section id="opportunities" className="bg-[#F8FAFC] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            kicker="Opportunity Radar"
            title="Six pathways to your next step"
            description="Sign in to browse live listings from approved providers and official destination links across every category."
          />
        </Reveal>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORY_HIGHLIGHTS.map((item, index) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.title} delay={index * 50} direction="up" className="h-full">
                <article className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-[#635BFF]/30 hover:shadow-lift">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#635BFF]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <Badge variant="brand" className="text-[10px]">
                      {item.badge}
                    </Badge>
                  </div>

                  <h3 className="mt-4 font-display text-base font-bold leading-snug text-[#0F172A]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="flex-1" />

                  <Link
                    href="/dashboard/opportunities"
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#635BFF] transition-colors hover:text-[#4338CA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40 focus-visible:ring-offset-2"
                  >
                    Explore {item.title}
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
