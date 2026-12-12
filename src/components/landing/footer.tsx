import Link from "next/link";
import { Logo } from "@/components/ui/logo";

const PLATFORM_LINKS = [
  { label: "Home", href: "/" },
  { label: "Explore Opportunities", href: "/dashboard/opportunities" },
  { label: "Career Paths", href: "/dashboard?tab=career-paths" },
  { label: "Features", href: "#features" },
  { label: "About", href: "#about" },
];

const PRODUCT_LINKS = [
  { label: "Resume Studio", href: "/dashboard/resumes" },
  { label: "Cover Letter Studio", href: "/dashboard/cover-letters" },
  { label: "Interview Preparation", href: "/dashboard/interview-prep" },
  { label: "Application Tracker", href: "/dashboard/applications" },
];

const RESOURCE_LINKS = [
  { label: "Support", href: "/support" },
  { label: "Help & FAQ", href: "/#faq" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Sign In", href: "/login" },
  { label: "Create Account", href: "/signup" },
];

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Logo href="/" size="md" showTagline />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-500">
              An AI career platform helping students, graduates, professionals and career
              switchers discover opportunities, prepare strong applications and build
              smarter career paths.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">
                Platform
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
                {PLATFORM_LINKS.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="transition-colors hover:text-[#635BFF]">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">
                Product
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
                {PRODUCT_LINKS.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="transition-colors hover:text-[#635BFF]">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">
                Resources
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
                {RESOURCE_LINKS.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="transition-colors hover:text-[#635BFF]">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} Aptivio AI. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/privacy-policy" className="hover:text-[#635BFF]">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-[#635BFF]">
              Terms &amp; Conditions
            </Link>
            <Link href="/support" className="hover:text-[#635BFF]">
              Support
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
