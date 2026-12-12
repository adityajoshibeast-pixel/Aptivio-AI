"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Compass,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  Map,
  Menu,
  Settings,
  Sparkles,
  User,
  X,
  FileText,
  Mail,
  MessageSquare,
  BriefcaseBusiness,
  Bell,
} from "lucide-react";
import { DASHBOARD_NAV_ITEMS } from "@/lib/constants";
import { cn, getInitials } from "@/lib/utils";
import { logout } from "@/lib/auth";
import { useAuth } from "@/hooks/useAuth";
import { Logo } from "@/components/ui/logo";
import { Badge } from "@/components/ui/badge";
import { FloatingAssistant } from "@/components/assistant/FloatingAssistant";
import { NotificationBell } from "@/components/notifications/notification-bell";
import type { DashboardSectionId } from "@/types";

const NAV_ICONS: Record<
  DashboardSectionId,
  React.ComponentType<{ className?: string }>
> = {
  overview: LayoutDashboard,
  profile: User,
  skills: Sparkles,
  resumes: FileText,
  "cover-letters": Mail,
  "interview-prep": MessageSquare,
  applications: BriefcaseBusiness,
  notifications: Bell,
  opportunities: Compass,
  "career-paths": Map,
  settings: Settings,
};

interface DashboardShellProps {
  children: React.ReactNode;
}

export function DashboardShell({ children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const { user, isEmailVerified } = useAuth();

  const displayName = user?.displayName || user?.email?.split("@")[0] || "Aptivio Member";
  const displayEmail = user?.email || "";

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      router.replace("/login");
    } finally {
      setLoggingOut(false);
    }
  };

  const isItemActive = (id: DashboardSectionId) => {
    if (pathname === "/profile") return id === "profile";
    if (pathname === "/skills") return id === "skills";
    if (pathname === "/settings") return id === "settings";
    if (pathname.startsWith("/dashboard/resumes")) return id === "resumes";
    if (pathname.startsWith("/dashboard/cover-letters")) return id === "cover-letters";
    if (pathname.startsWith("/dashboard/interview-prep")) return id === "interview-prep";
    if (pathname.startsWith("/dashboard/applications")) return id === "applications";
    if (pathname.startsWith("/dashboard/notifications")) return id === "notifications";
    if (pathname.startsWith("/dashboard/opportunities")) return id === "opportunities";
    if (pathname === "/dashboard") {
      if (activeTab) return id === activeTab;
      return id === "overview";
    }
    return false;
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1" aria-label="Dashboard Navigation">
      {DASHBOARD_NAV_ITEMS.map((item) => {
        const Icon = NAV_ICONS[item.id];
        const active = isItemActive(item.id);
        return (
          <Link
            key={item.id}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-[#172554] text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-[#172554]"
            )}
          >
            <span className="flex items-center gap-3">
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  active ? "text-[#38BDF8]" : "text-slate-400"
                )}
              />
              <span>{item.label}</span>
            </span>
            {item.comingSoon && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                  active
                    ? "bg-white/15 text-white"
                    : "bg-slate-100 text-slate-500"
                )}
              >
                Soon
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-[#F8FAFC] lg:h-dvh lg:flex-row lg:overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 flex-col border-r border-slate-200 bg-white p-5 lg:flex lg:h-full lg:min-h-0 lg:w-72">
        <div className="shrink-0 px-2 pb-6 pt-1">
          <Logo href="/" size="md" />
        </div>

        <div className="sidebar-scroll -mx-1 min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-1 pb-4">
          {renderNavLinks()}
        </div>

        <div className="shrink-0 space-y-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#7557E8] text-xs font-bold text-white">
              {getInitials(displayName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#172554]">
                {displayName}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {displayEmail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
          >
            {loggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            <span>{loggingOut ? "Signing out..." : "Log Out"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Logo href="/" size="sm" />
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            <Badge variant={isEmailVerified ? "success" : "demo"}>
              {isEmailVerified ? "Verified Account" : "Email Verification Pending"}
            </Badge>
            <span className="text-xs text-slate-500">
              Firebase Authenticated Session
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/support"
              aria-label="Support"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-[#172554] transition-colors hover:border-[#7557E8]/40 hover:bg-[#F4F1FE] hover:text-[#7557E8]"
            >
              <LifeBuoy className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Support</span>
            </Link>
            <NotificationBell />
            <Link
              href="/profile"
              className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 text-xs font-medium text-[#172554] transition-colors hover:bg-slate-50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#7557E8] text-[11px] font-bold text-white">
                {getInitials(displayName)}
              </span>
              <span className="hidden sm:inline">My Profile</span>
            </Link>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 flex max-h-dvh w-72 flex-col bg-white p-5 shadow-elevated">
              <div className="mb-6 flex shrink-0 items-center justify-between">
                <Logo href="/" size="md" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  aria-label="Close navigation menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="sidebar-scroll -mx-1 min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-1 pb-4">
                {renderNavLinks(() => setMobileMenuOpen(false))}
              </div>

              <div className="shrink-0 space-y-1 border-t border-slate-100 pt-4">
                <Link
                  href="/support"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-[#F4F1FE] hover:text-[#7557E8]"
                >
                  <LifeBuoy className="h-4 w-4" />
                  <span>Support</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  disabled={loggingOut}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-700"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="min-h-0 min-w-0 flex-1 p-4 sm:p-6 lg:overflow-y-auto lg:overscroll-y-contain lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
          <footer className="mx-auto mt-10 flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-200/80 pb-6 pr-20 pt-4 text-xs text-slate-400">
            <span>&copy; {new Date().getFullYear()} Aptivio AI</span>
            <nav aria-label="Legal and support" className="flex flex-wrap items-center gap-4">
              <Link href="/privacy-policy" className="transition-colors hover:text-[#172554]">
                Privacy Policy
              </Link>
              <Link href="/terms" className="transition-colors hover:text-[#172554]">
                Terms &amp; Conditions
              </Link>
            </nav>
          </footer>
        </main>
      </div>
      <FloatingAssistant />
    </div>
  );
}
