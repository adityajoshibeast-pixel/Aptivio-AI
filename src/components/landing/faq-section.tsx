"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { LANDING_FAQS } from "@/lib/constants";
import { Reveal } from "@/components/landing/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

export function FaqSection() {
  return (
    <section id="faq" className="border-y border-slate-200/70 bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            kicker="FAQ"
            title="Frequently asked questions"
            description="Clear answers about the platform, the opportunities it supports and how the AI tools work."
          />
        </Reveal>

        <Reveal delay={80}>
          <Accordion type="single" collapsible className="mt-10 space-y-3">
            {LANDING_FAQS.map((faq, index) => (
              <AccordionItem key={faq.question} value={`faq-${index}`}>
                <AccordionTrigger>{faq.question}</AccordionTrigger>
                <AccordionContent>{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </div>
    </section>
  );
}
