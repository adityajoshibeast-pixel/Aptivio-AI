import Link from "next/link";
import {
  ArrowUpRight,
  Briefcase,
  GraduationCap,
  Laptop,
  Rocket,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const AUDIENCES = [
  {
    title: "Students & Freshers",
    subtitle: "Bridge campus to career",
    description:
      "Translate academic projects and foundational skills into clear, entry-ready career directions with age-safe guidance.",
    icon: GraduationCap,
  },
  {
    title: "Early & Mid Professionals",
    subtitle: "Accelerate your trajectory",
    description:
      "Benchmark your current capabilities against next-level roles and spot the exact competencies that unlock growth.",
    icon: Briefcase,
  },
  {
    title: "Freelancers & Independents",
    subtitle: "Position your expertise",
    description:
      "Package your multidisciplinary strengths and discover adjacent niches where your skills command higher value.",
    icon: Laptop,
  },
  {
    title: "Career Switchers",
    subtitle: "Pivot with confidence",
    description:
      "Uncover transferable skills from your prior experience and follow a structured transition roadmap.",
    icon: Rocket,
  },
];

export function CareerDiscoverySection() {
  return (
    <section
      id="career-discovery"
      className="border-y border-slate-200/70 bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#7557E8]">
              Career Discovery
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#172554] sm:text-4xl">
              Built for every stage of ambition
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Whether you are taking your first step or reinventing your path,
              Aptivio AI adapts to where you are today.
            </p>
          </div>
          <Button variant="outline" asChild className="w-fit gap-1.5">
            <Link href="/dashboard">
              Preview Dashboard
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {AUDIENCES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-6 transition-colors hover:bg-white hover:shadow-soft"
              >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#172554] text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#7557E8]">
                    {item.subtitle}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-[#172554]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
