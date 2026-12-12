"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Loader2,
  MailWarning,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { getFirebaseAuthErrorMessage, resendVerificationEmail } from "@/lib/auth";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { useAuth } from "@/hooks/useAuth";
import type { DbUserProfile, UserSkillRecord } from "@/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { OpportunityRadar } from "@/components/opportunities/opportunity-radar";
import { CareerPaths } from "@/components/dashboard/career-paths";
import { SettingsPage } from "@/components/settings/settings-page";

const EXPLORE_TABS = {
  career_paths: <CareerPaths />,
  settings: <SettingsPage />,
};

export function DashboardOverview() {
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab");
  const { user, isEmailVerified, refreshUser } = useAuth();

  const [dbProfile, setDbProfile] = useState<DbUserProfile | null>(null);
  const [userSkills, setUserSkills] = useState<UserSkillRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setLoadingData(true);
    setLoadError(null);
    try {
      const [profileRes, skillsRes] = await Promise.all([
        authorizedFetch<{ profile: DbUserProfile }>("/api/profile"),
        authorizedFetch<{ skills: UserSkillRecord[] }>("/api/user-skills"),
      ]);
      setDbProfile(profileRes.profile);
      setUserSkills(skillsRes.skills);
    } catch (err) {
      setLoadError(
        err instanceof ApiError
          ? err.message
          : "Failed to load dashboard data."
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!activeTab) {
      loadDashboardData();
    }
  }, [activeTab, loadDashboardData]);

  if (activeTab === "opportunities") {
    return <OpportunityRadar />;
  }

  if (activeTab === "career-paths" || activeTab === "career_paths") {
    return <CareerPaths />;
  }

  if (activeTab === "settings") {
    return <SettingsPage />;
  }

  const displayName =
    dbProfile?.full_name || user?.displayName || "Aptivio Member";
  const displayEmail = dbProfile?.email || user?.email || "";

  const handleResendVerification = async () => {
    if (!user) return;
    setResending(true);
    setVerifyNotice(null);
    try {
      await resendVerificationEmail(user);
      setVerifyNotice(
        `Verification email sent to ${user.email}. Please check your inbox.`
      );
    } catch (err) {
      setVerifyNotice(getFirebaseAuthErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  const handleRefreshVerification = async () => {
    await refreshUser();
    setVerifyNotice("Account status refreshed.");
  };

  // Real database statistics
  const totalSkills = userSkills.length;
  const strengthsCount = userSkills.filter(
    (s) => s.skill_type === "Strength"
  ).length;
  const interestedCount = userSkills.filter(
    (s) => s.skill_type === "Interested"
  ).length;

  // Profile completion derived strictly from verified auth + database records
  const checks = [
    { label: "Full name", done: Boolean(dbProfile?.full_name?.trim()) },
    { label: "Email verified", done: isEmailVerified },
    {
      label: "Country & city",
      done: Boolean(dbProfile?.country?.trim() && dbProfile?.city?.trim()),
    },
    { label: "Age range", done: Boolean(dbProfile?.age_range) },
    { label: "At least 1 skill", done: totalSkills > 0 },
  ];
  const completedCount = checks.filter((c) => c.done).length;
  const completionPct = Math.round((completedCount / checks.length) * 100);

  return (
    <div className="space-y-6">
      {/* Email Verification Banner if not verified */}
      {user && !isEmailVerified && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <MailWarning className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="text-xs text-amber-950">
              <p className="font-semibold">Verify your email address</p>
              <p className="mt-0.5 text-amber-800">
                We sent a verification link to{" "}
                <span className="font-medium">{displayEmail}</span>. Verify your
                email to secure your account.
              </p>
              {verifyNotice && (
                <p className="mt-1.5 font-medium text-[#172554]">
                  {verifyNotice}
                </p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleResendVerification}
              disabled={resending}
            >
              {resending ? "Sending..." : "Resend Email"}
            </Button>
            <Button
              size="sm"
              variant="default"
              onClick={handleRefreshVerification}
              className="gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              I&apos;ve Verified
            </Button>
          </div>
        </div>
      )}

      {/* Welcome Banner */}
      <section className="rounded-2xl bg-[#172554] p-6 text-white shadow-soft sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="sky"
                className="border-white/15 bg-white/10 text-[#38BDF8]"
              >
                <Sparkles className="h-3 w-3" />
                Aptivio AI Workspace
              </Badge>
              {dbProfile?.age_range === "13-17" && (
                <Badge className="border-amber-300/30 bg-amber-400/20 text-amber-200">
                  Student Safety Mode
                </Badge>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome, {displayName}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
              Signed in as {displayEmail}. Manage your profile and skill
              inventory to prepare for personalized career intelligence.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button variant="violet" asChild className="gap-2 shadow-sm">
              <Link href="/skills">
                Manage Skills
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {loadError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {loadError}
          </span>
          <Button size="sm" variant="outline" onClick={loadDashboardData}>
            Retry
          </Button>
        </div>
      )}

      {loadingData ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#7557E8]" />
          Loading your career metrics...
        </div>
      ) : (
        <>
          {/* Real Database Skill Metrics */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="flex items-center justify-between p-6">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Total Saved Skills
                  </p>
                  <p className="mt-2 text-3xl font-bold text-[#172554]">
                    {totalSkills}
                  </p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F4F1FE] text-[#7557E8]">
                  <Sparkles className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-6">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Strengths
                  </p>
                  <p className="mt-2 text-3xl font-bold text-emerald-700">
                    {strengthsCount}
                  </p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-6">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Areas of Interest
                  </p>
                  <p className="mt-2 text-3xl font-bold text-[#0284C7]">
                    {interestedCount}
                  </p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-[#0284C7]">
                  <Target className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Profile Completion & Saved Skills Summary */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-6">
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Profile Completion</CardTitle>
                    <CardDescription>
                      Calculated from your saved profile and skills.
                    </CardDescription>
                  </div>
                  <span className="text-2xl font-bold text-[#7557E8]">
                    {completionPct}%
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <Progress value={completionPct} />

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {checks.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center gap-2.5 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                    >
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          item.done ? "text-emerald-600" : "text-slate-300"
                        }`}
                      />
                      <span
                        className={
                          item.done
                            ? "font-medium text-slate-700"
                            : "text-slate-400"
                        }
                      >
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button size="sm" variant="outline" asChild>
                    <Link href="/profile">Update Profile</Link>
                  </Button>
                  <Button size="sm" variant="violet" asChild>
                    <Link href="/skills">Manage Skills</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Saved Skills Preview or Empty State */}
            <Card className="lg:col-span-6">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Your Skill Profile</CardTitle>
                    <CardDescription>
                      Recent skills saved in your PostgreSQL profile.
                    </CardDescription>
                  </div>
                  <Button size="sm" variant="outline" asChild>
                    <Link href="/skills">View All</Link>
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {userSkills.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                    <Compass className="mx-auto h-7 w-7 text-[#7557E8]" />
                    <p className="mt-3 text-sm font-semibold text-[#172554]">
                      You haven&apos;t added any skills yet
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      Add your existing strengths and skills you want to learn
                      so Aptivio AI can map your career readiness.
                    </p>
                    <Button
                      size="sm"
                      variant="violet"
                      asChild
                      className="mt-4 gap-1.5"
                    >
                      <Link href="/skills">
                        <Plus className="h-3.5 w-3.5" />
                        Add Your First Skill
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {userSkills.slice(0, 5).map((skill) => (
                      <div
                        key={skill.id}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                      >
                        <div className="min-w-0 pr-3">
                          <p className="truncate text-sm font-semibold text-[#172554]">
                            {skill.display_name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {skill.category_name} &middot;{" "}
                            {skill.proficiency_level}
                          </p>
                        </div>
                        <Badge
                          variant={
                            skill.skill_type === "Strength" ? "success" : "sky"
                          }
                          className="shrink-0 text-[11px]"
                        >
                          {skill.skill_type}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}

                {dbProfile && (
                  <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#38BDF8]" />
                      {dbProfile.city || dbProfile.country
                        ? `${dbProfile.city}${
                            dbProfile.city && dbProfile.country ? ", " : ""
                          }${dbProfile.country}`
                        : "Location not set"}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Age Range: {dbProfile.age_range || "Not set"}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
