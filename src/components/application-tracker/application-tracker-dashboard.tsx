"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDownUp,
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  Check,
  Clock3,
  Loader2,
  Plus,
  Search,
} from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { formatApplicationDate, formatApplicationTimestamp, formatApplicationTimestampDate, localDateInputValue } from "@/lib/application-tracker/dates";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ApplicationEventRecord, ApplicationRecord, ApplicationStatus } from "@/types";

interface ApplicationStats {
  total: number;
  saved: number;
  applied: number;
  interviews: number;
  offers: number;
  rejected: number;
}

interface DashboardResponse {
  stats: ApplicationStats;
  recentApplications: ApplicationRecord[];
  upcomingFollowUps: ApplicationRecord[];
  overdueFollowUps: ApplicationRecord[];
  upcomingDeadlines: ApplicationRecord[];
  overdueDeadlines: ApplicationRecord[];
  recentActivity: Array<ApplicationEventRecord & {
    application: { company_name: string; role_title: string };
  }>;
}

const statusLabels: Record<ApplicationStatus, string> = {
  saved: "Saved",
  preparing: "Preparing",
  applied: "Applied",
  assessment: "Assessment",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

const statusClasses: Record<ApplicationStatus, string> = {
  saved: "bg-slate-100 text-slate-700",
  preparing: "bg-violet-100 text-violet-700",
  applied: "bg-sky-100 text-sky-700",
  assessment: "bg-amber-100 text-amber-800",
  interview: "bg-indigo-100 text-indigo-700",
  offer: "bg-emerald-100 text-emerald-700",
  rejected: "bg-red-100 text-red-700",
  withdrawn: "bg-slate-100 text-slate-600",
};

function StatusBadge({ status }: { status: ApplicationStatus }) {
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusClasses[status]}`}>{statusLabels[status]}</span>;
}

export function ApplicationTrackerDashboard() {
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [workArrangement, setWorkArrangement] = useState("");
  const [sort, setSort] = useState("created_at");
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [busyFollowUp, setBusyFollowUp] = useState<string | null>(null);

  const load = useCallback(async (offset = 0, append = false) => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ limit: "25", offset: String(offset), sort });
    if (query) params.set("q", query);
    if (status) params.set("status", status);
    if (employmentType) params.set("employmentType", employmentType);
    if (workArrangement) params.set("workArrangement", workArrangement);
    const today = localDateInputValue();
    try {
      const [list, summary] = await Promise.all([
        authorizedFetch<{ applications: ApplicationRecord[]; hasMore: boolean }>(`/api/applications?${params.toString()}`),
        authorizedFetch<DashboardResponse>(`/api/applications/stats?today=${today}`),
      ]);
      setApplications((current) => append ? [...current, ...list.applications] : list.applications);
      setHasMore(list.hasMore);
      setDashboard(summary);
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not load applications.");
    } finally {
      setLoading(false);
    }
  }, [query, status, employmentType, workArrangement, sort]);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => { void load(); }, [load]);

  const completeFollowUp = async (application: ApplicationRecord) => {
    setBusyFollowUp(application.id);
    setError("");
    try {
      await authorizedFetch(`/api/applications/${application.id}/events`, {
        method: "POST",
        body: JSON.stringify({
          eventType: "follow_up_completed",
          description: "Scheduled follow-up marked complete.",
        }),
      });
      await load();
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not complete the follow-up.");
    } finally {
      setBusyFollowUp(null);
    }
  };

  const hasFilters = Boolean(search.trim() || status || employmentType || workArrangement);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#172554]">Application Tracker</h1>
          <p className="mt-1 text-sm text-slate-500">Keep your opportunities, next steps, and application history organized.</p>
        </div>
        <Link href="/dashboard/applications/new">
          <Button variant="violet" className="w-full gap-2 sm:w-auto"><Plus className="h-4 w-4" />Add application</Button>
        </Link>
      </header>

      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div>}

      <section aria-label="Application summary" className="grid gap-3 grid-cols-2 sm:grid-cols-3 xl:grid-cols-6">
        {([
          ["Total applications", dashboard?.stats.total],
          ["Saved", dashboard?.stats.saved],
          ["Applied", dashboard?.stats.applied],
          ["Interviews", dashboard?.stats.interviews],
          ["Offers", dashboard?.stats.offers],
          ["Rejected", dashboard?.stats.rejected],
        ] as Array<[string, number | undefined]>).map(([label, count]) => (
          <Card key={label}><CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-bold text-[#172554]">{loading ? "—" : count ?? 0}</p>
          </CardContent></Card>
        ))}
        {hasMore && <div className="col-span-full flex justify-center pt-2"><Button variant="outline" disabled={loading} onClick={() => void load(applications.length, true)}>{loading ? "Loading..." : "Load more applications"}</Button></div>}
      </section>

      <Card><CardContent className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-5">
        <label className="relative sm:col-span-2 xl:col-span-1">
          <span className="sr-only">Search company or role</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search company or role" className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15" />
        </label>
        <label><span className="sr-only">Filter by application status</span><select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">All statuses</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label><span className="sr-only">Filter by employment type</span><select value={employmentType} onChange={(event) => setEmploymentType(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">All employment types</option><option>Full-time</option><option>Part-time</option><option>Internship</option><option>Apprenticeship</option><option>Other</option></select></label>
        <label><span className="sr-only">Filter by work arrangement</span><select value={workArrangement} onChange={(event) => setWorkArrangement(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">All arrangements</option><option>Remote</option><option>Hybrid</option><option>On-site</option><option>Not specified</option></select></label>
        <label className="relative"><span className="sr-only">Sort applications</span><ArrowDownUp className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><select value={sort} onChange={(event) => setSort(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm"><option value="created_at">Recently added</option><option value="applied_at">Date applied</option><option value="next_follow_up_at">Upcoming follow-up</option><option value="application_deadline">Deadline</option></select></label>
      </CardContent></Card>

      <section aria-labelledby="applications-heading" className="space-y-3">
        <h2 id="applications-heading" className="text-lg font-semibold text-[#172554]">Applications</h2>
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" />Loading applications...</div>
        ) : applications.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <BriefcaseBusiness className="h-8 w-8 text-[#7557E8]" />
            <h3 className="mt-3 text-lg font-semibold text-[#172554]">{hasFilters ? "No applications match these filters" : "No applications yet"}</h3>
            <p className="mt-1 max-w-md text-sm text-slate-500">{hasFilters ? "Adjust your search or filters to see more results." : "Save an opportunity to start tracking its status, important dates, and next steps."}</p>
            {!hasFilters && <Link href="/dashboard/applications/new" className="mt-4"><Button variant="violet" className="gap-2"><Plus className="h-4 w-4" />Add your first application</Button></Link>}
          </CardContent></Card>
        ) : (
          <div className="space-y-3">
            {applications.map((application) => (
              <Card key={application.id}><CardContent className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/dashboard/applications/${application.id}`} className="truncate text-base font-semibold text-[#172554] hover:text-[#7557E8]">{application.role_title}</Link>
                    <StatusBadge status={application.application_status} />
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{application.company_name}{application.location ? ` · ${application.location}` : ""}</p>
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>Added {formatApplicationTimestampDate(application.created_at)}</span>
                    {application.applied_at && <span>Applied {formatApplicationDate(application.applied_at)}</span>}
                    {application.next_follow_up_at && <span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" />Follow-up {formatApplicationDate(application.next_follow_up_at)}</span>}
                    {application.application_deadline && <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />Deadline {formatApplicationDate(application.application_deadline)}</span>}
                  </p>
                </div>
                <Link href={`/dashboard/applications/${application.id}`}><Button variant="outline" size="sm">View details</Button></Link>
              </CardContent></Card>
            ))}
          </div>
        )}
      </section>

      {!loading && dashboard && (
        <section className="grid gap-4 xl:grid-cols-2">
          <Card><CardContent className="p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#172554]"><Clock3 className="h-4 w-4 text-amber-600" />Follow-ups</h2>
            <ReminderList
              overdue={dashboard.overdueFollowUps}
              upcoming={dashboard.upcomingFollowUps}
              dateField="next_follow_up_at"
              onComplete={(application) => void completeFollowUp(application)}
              busyId={busyFollowUp}
            />
          </CardContent></Card>
          <Card><CardContent className="p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#172554]"><CalendarDays className="h-4 w-4 text-sky-600" />Deadlines</h2>
            <ReminderList
              overdue={dashboard.overdueDeadlines}
              upcoming={dashboard.upcomingDeadlines}
              dateField="application_deadline"
            />
          </CardContent></Card>
          <Card className="xl:col-span-2"><CardContent className="p-5">
            <h2 className="text-base font-semibold text-[#172554]">Recent activity</h2>
            {dashboard.recentActivity.length === 0 ? <p className="mt-3 text-sm text-slate-500">Application activity will appear here.</p> : (
              <ol className="mt-4 space-y-3">
                {dashboard.recentActivity.map((event) => (
                  <li key={event.id} className="flex gap-3 border-l-2 border-violet-100 pl-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-800">{event.description}</p>
                      <Link href={`/dashboard/applications/${event.application_id}`} className="text-xs text-[#7557E8] hover:underline">{event.application.role_title} · {event.application.company_name}</Link>
                    </div>
                    <time className="shrink-0 text-right text-xs text-slate-500">{formatApplicationTimestamp(event.created_at)}</time>
                  </li>
                ))}
              </ol>
            )}
          </CardContent></Card>
        </section>
      )}
    </div>
  );
}

function ReminderList({
  overdue,
  upcoming,
  dateField,
  onComplete,
  busyId,
}: {
  overdue: ApplicationRecord[];
  upcoming: ApplicationRecord[];
  dateField: "next_follow_up_at" | "application_deadline";
  onComplete?: (application: ApplicationRecord) => void;
  busyId?: string | null;
}) {
  const rows = [
    ...overdue.map((application) => ({ application, isOverdue: true })),
    ...upcoming.map((application) => ({ application, isOverdue: false })),
  ];
  if (!rows.length) return <p className="mt-3 text-sm text-slate-500">Nothing due right now.</p>;
  return (
    <ul className="mt-3 space-y-2">
      {rows.map(({ application, isOverdue }) => (
        <li key={application.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
          <div className="min-w-0">
            <Link href={`/dashboard/applications/${application.id}`} className="block truncate text-sm font-medium text-[#172554] hover:text-[#7557E8]">{application.role_title}</Link>
            <p className={`text-xs ${isOverdue ? "text-red-600" : "text-slate-500"}`}>{application.company_name} · {formatApplicationDate(application[dateField])}{isOverdue ? " · Overdue" : ""}</p>
          </div>
          {onComplete && <Button size="sm" variant="outline" disabled={busyId === application.id} onClick={() => onComplete(application)} className="shrink-0"><Check className="h-3.5 w-3.5" />Mark done</Button>}
        </li>
      ))}
    </ul>
  );
}
