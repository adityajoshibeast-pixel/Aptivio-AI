import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { Badge } from "@/components/ui/badge";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] lg:grid lg:grid-cols-12">
      {/* Left Brand Panel (desktop) */}
      <aside className="relative hidden flex-col justify-between bg-[#172554] p-10 text-white lg:col-span-5 lg:flex xl:p-12">
        <div>
          <Logo href="/" size="lg" inverted showTagline />
          <div className="mt-14 max-w-md">
            <Badge
              variant="sky"
              className="border-white/15 bg-white/10 text-[#38BDF8]"
            >
              Career &amp; Opportunity Intelligence
            </Badge>
            <h2 className="mt-5 font-display text-3xl font-bold leading-tight tracking-tight">
              Your potential deserves a structured path forward.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              Aptivio AI helps students, freshers, professionals, and
              freelancers map their capabilities and grow with confidence.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#38BDF8]" />
            <div>
              <p className="text-sm font-semibold text-white">
                Privacy-First &amp; Age-Safe by Design
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                We collect age ranges instead of exact birth dates and enforce
                Student Safety Mode for learners aged 13–17.
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Form Container */}
      <main className="flex flex-col justify-center px-4 py-10 sm:px-6 lg:col-span-7 lg:px-12">
        <div className="mx-auto w-full max-w-lg">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <Logo href="/" size="md" />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#172554]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </Link>
          </div>

          <div className="mb-6 hidden lg:block">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-[#172554]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Aptivio AI
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-soft sm:p-8">
            <div className="mb-6">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#172554]">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
            </div>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
