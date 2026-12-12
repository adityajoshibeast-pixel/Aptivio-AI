import { Counter } from "@/components/landing/counter";
import { Reveal } from "@/components/landing/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

const STATS = [
  { value: 6, suffix: "", label: "Opportunity categories", hint: "Jobs to certifications" },
  { value: 6, suffix: "", label: "Curated career paths", hint: "Strength and gap mapping" },
  { value: 4, suffix: "", label: "AI preparation tools", hint: "Resume to interview" },
  { value: 5, suffix: "", label: "Guided steps", hint: "Profile to progress" },
];

export function PlatformStats() {
  return (
    <section className="border-y border-slate-200/70 bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            kicker="Platform at a glance"
            title="Built around practical career building blocks"
            description="Core modules available inside the Aptivio AI workspace."
          />
        </Reveal>

        <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {STATS.map((stat, index) => (
            <Reveal key={stat.label} delay={index * 60} direction="zoom">
              <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-6 text-center shadow-soft">
                <Counter
                  value={stat.value}
                  suffix={stat.suffix}
                  className="font-display text-4xl font-extrabold text-[#635BFF]"
                />
                <p className="mt-2 text-sm font-semibold text-[#0F172A]">{stat.label}</p>
                <p className="mt-1 text-xs text-slate-500">{stat.hint}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
