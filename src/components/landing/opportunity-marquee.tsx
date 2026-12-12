import {
  Award,
  BadgeCheck,
  Briefcase,
  GraduationCap,
  Laptop,
  Rocket,
  Trophy,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Marquee } from "@/components/landing/marquee";

interface OpportunityType {
  label: string;
  icon: LucideIcon;
  tone: string;
}

const OPPORTUNITY_TYPES: OpportunityType[] = [
  { label: "Jobs", icon: Briefcase, tone: "text-[#635BFF] bg-[#EEF2FF]" },
  { label: "Internships", icon: GraduationCap, tone: "text-[#0891B2] bg-[#ECFEFF]" },
  { label: "Scholarships", icon: Award, tone: "text-[#635BFF] bg-[#EEF2FF]" },
  { label: "Apprenticeships", icon: Wrench, tone: "text-[#0891B2] bg-[#ECFEFF]" },
  { label: "Competitions", icon: Trophy, tone: "text-[#635BFF] bg-[#EEF2FF]" },
  { label: "Certifications", icon: BadgeCheck, tone: "text-[#0891B2] bg-[#ECFEFF]" },
  { label: "Remote Opportunities", icon: Laptop, tone: "text-[#635BFF] bg-[#EEF2FF]" },
  { label: "Skill Development", icon: Rocket, tone: "text-[#0891B2] bg-[#ECFEFF]" },
];

function TypePill({ label, icon: Icon, tone }: OpportunityType) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] shadow-xs">
      <span className={`flex h-6 w-6 items-center justify-center rounded-full ${tone}`}>
        <Icon className="h-3.5 w-3.5" />
      </span>
      {label}
    </span>
  );
}

export function OpportunityMarquee() {
  const firstRow = OPPORTUNITY_TYPES.slice(0, 4);
  const secondRow = OPPORTUNITY_TYPES.slice(4);

  return (
    <section
      aria-label="Opportunity types available on Aptivio AI"
      className="border-y border-slate-200/70 bg-white/60 py-7"
    >
      <div className="space-y-3">
        <Marquee
          items={firstRow.map((item) => (
            <TypePill key={item.label} {...item} />
          ))}
          direction="left"
        />
        <Marquee
          items={secondRow.map((item) => (
            <TypePill key={item.label} {...item} />
          ))}
          direction="right"
        />
      </div>
    </section>
  );
}
