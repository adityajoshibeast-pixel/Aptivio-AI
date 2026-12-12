import { LandingHeader } from "@/components/landing/header";
import { HeroSection } from "@/components/landing/hero-section";
import { OpportunityMarquee } from "@/components/landing/opportunity-marquee";
import { PlatformHighlights } from "@/components/landing/platform-highlights";
import { AboutSection } from "@/components/landing/about-section";
import { FeatureShowcaseSection } from "@/components/landing/feature-showcase-section";
import { HowItWorksSection } from "@/components/landing/how-it-works-section";
import { GrowthTimeline } from "@/components/landing/growth-timeline";
import { PlatformStats } from "@/components/landing/platform-stats";
import { FaqSection } from "@/components/landing/faq-section";
import { FinalCta } from "@/components/landing/final-cta";
import { Footer } from "@/components/landing/footer";
import { ScrollProgress } from "@/components/landing/scroll-progress";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Reveal content without JavaScript (progressive enhancement). */}
      <noscript>
        <style>{`.reveal{opacity:1!important;transform:none!important}`}</style>
      </noscript>
      <ScrollProgress />
      <LandingHeader />
      <main id="top" className="flex-1">
        <HeroSection />
        <OpportunityMarquee />
        <PlatformHighlights />
        <AboutSection />
        <FeatureShowcaseSection />
        <HowItWorksSection />
        <GrowthTimeline />
        <PlatformStats />
        <FaqSection />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
