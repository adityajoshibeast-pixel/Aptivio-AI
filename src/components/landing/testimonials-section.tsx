import { Quote } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/landing/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

const TESTIMONIALS = [
  {
    quote:
      "I used to jump between job boards with no plan. Having opportunities, skills and application steps in one place made the whole process feel manageable.",
    name: "Aisha K.",
    role: "Final-year student",
  },
  {
    quote:
      "The career path view helped me see which of my existing skills transferred into a new role — and what I still needed to learn.",
    name: "Daniel M.",
    role: "Career switcher",
  },
  {
    quote:
      "Preparing answers for role-specific interview questions before applying gave me much more confidence in the conversation.",
    name: "Priya S.",
    role: "Early-career analyst",
  },
];

export function TestimonialsSection() {
  return (
    <section id="testimonials" className="bg-[#F8FAFC] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            kicker="Community voices"
            title="How people use Aptivio AI"
            description="Sample testimonials shown for preview purposes until verified reviews are available."
          />
        </Reveal>

        <div className="mt-6 flex justify-center">
          <Badge variant="demo">Demo testimonials</Badge>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {TESTIMONIALS.map((item, index) => (
            <Reveal key={item.name} delay={index * 70} className="h-full">
              <figure className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft">
                <Quote className="h-6 w-6 text-[#635BFF]/40" aria-hidden="true" />
                <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-slate-700">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-6 border-t border-slate-100 pt-4">
                  <p className="text-sm font-semibold text-[#0F172A]">{item.name}</p>
                  <p className="text-xs text-slate-500">
                    {item.role} · Sample profile
                  </p>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
