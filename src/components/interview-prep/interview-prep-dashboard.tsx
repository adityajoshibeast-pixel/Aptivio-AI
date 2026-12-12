"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Loader2,
  Plus,
  Search,
  Target,
  Trash2,
  Trophy,
} from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { InterviewSessionRecord, InterviewSessionStatus } from "@/types";

interface SessionListResponse {
  sessions: InterviewSessionRecord[];
  hasMore: boolean;
  stats: { total: number; completed: number; averageScore: number | null; scoredSessions: number };
}

const statusLabels: Record<InterviewSessionStatus, string> = {
  draft: "Setup saved",
  in_progress: "In progress",
  completed: "Completed",
};
const typeLabels: Record<InterviewSessionRecord["interview_type"], string> = {
  general: "General",
  hr: "HR",
  technical: "Technical",
  behavioral: "Behavioral",
  situational: "Situational",
  "role-specific": "Role-specific",
};

function displayDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function InterviewPrepDashboard() {
  const [sessions, setSessions] = useState<InterviewSessionRecord[]>([]);
  const [stats, setStats] = useState<SessionListResponse["stats"]>({ total: 0, completed: 0, averageScore: null, scoredSessions: 0 });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const requestSequence = useRef(0);

  const load = useCallback(async (offset = 0, append = false) => {
    const requestId = ++requestSequence.current;
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");
    const params = new URLSearchParams({ limit: "20", offset: String(offset) });
    if (query) params.set("q", query);
    if (status) params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    try {
      const result = await authorizedFetch<SessionListResponse>(`/api/interview-sessions?${params.toString()}`);
      if (requestId !== requestSequence.current) return;
      setSessions((current) => append ? [...current, ...result.sessions] : result.sessions);
      setStats(result.stats);
      setHasMore(result.hasMore);
    } catch (err) {
      if (requestId !== requestSequence.current) return;
      setError(err instanceof ApiError ? err.message : "Failed to load interview sessions.");
    } finally {
      if (requestId === requestSequence.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [query, status, from, to]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setQuery(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);
  useEffect(() => { void load(0); }, [load]);

  const remove = async (session: InterviewSessionRecord) => {
    if (!window.confirm(`Delete the interview practice for “${session.job_title}”? All questions, answers, and feedback will also be deleted.`)) return;
    setBusyId(session.id);
    setError("");
    try {
      await authorizedFetch(`/api/interview-sessions/${session.id}`, { method: "DELETE" });
      setSessions((current) => current.filter((item) => item.id !== session.id));
      setStats((current) => ({
        ...current,
        total: Math.max(0, current.total - 1),
        completed: current.completed - (session.status === "completed" ? 1 : 0),
      }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete interview session.");
    } finally {
      setBusyId(null);
    }
  };

  const filtersActive = Boolean(search.trim() || status || from || to);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#172554]">Interview Preparation</h1>
          <p className="mt-1 text-sm text-slate-500">Practice realistic interview questions and get constructive feedback.</p>
        </div>
        <Link href="/dashboard/interview-prep/new"><Button variant="violet" className="gap-2"><Plus className="h-4 w-4" />Start New Interview</Button></Link>
      </header>

      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="flex items-center justify-between p-5"><div><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total sessions</p><p className="mt-2 text-3xl font-bold text-[#172554]">{loading ? "—" : stats.total}</p></div><ClipboardList className="h-6 w-6 text-[#7557E8]" /></CardContent></Card>
        <Card><CardContent className="flex items-center justify-between p-5"><div><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Completed</p><p className="mt-2 text-3xl font-bold text-emerald-700">{loading ? "—" : stats.completed}</p></div><Trophy className="h-6 w-6 text-emerald-600" /></CardContent></Card>
        <Card><CardContent className="flex items-center justify-between p-5"><div><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Average coaching score</p><p className="mt-2 text-3xl font-bold text-[#172554]">{loading ? "—" : stats.averageScore === null ? "—" : `${stats.averageScore}/10`}</p><p className="mt-1 text-[11px] text-slate-500">{stats.scoredSessions < 2 ? "Available after 2 scored sessions" : `${stats.scoredSessions} scored sessions`}</p></div><Target className="h-6 w-6 text-[#0284C7]" /></CardContent></Card>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative sm:col-span-2">
            <span className="sr-only">Search interview sessions</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search role or company" className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15" />
          </label>
          <label><span className="sr-only">Filter by status</span><select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">All statuses</option><option value="draft">Setup saved</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></label>
          <div className="grid grid-cols-2 gap-2">
            <input aria-label="Sessions created from" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="h-10 min-w-0 rounded-lg border border-slate-200 px-2 text-xs" />
            <input aria-label="Sessions created to" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className="h-10 min-w-0 rounded-lg border border-slate-200 px-2 text-xs" />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" />Loading practice sessions...</div>
      ) : sessions.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F4F1FE] text-[#7557E8]"><ClipboardList className="h-6 w-6" /></div>
            <h2 className="mt-4 text-lg font-semibold text-[#172554]">{filtersActive ? "No sessions match these filters" : "Start your first interview practice"}</h2>
            <p className="mt-1 max-w-md text-sm text-slate-500">{filtersActive ? "Try changing the search, status, or date range." : "Choose a role and interview style. Questions will be tailored to the career information you have saved."}</p>
            {!filtersActive && <Link href="/dashboard/interview-prep/new" className="mt-5"><Button variant="violet" className="gap-2"><Plus className="h-4 w-4" />Set up an interview</Button></Link>}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => {
            const href = session.status === "completed"
              ? `/dashboard/interview-prep/${session.id}/report`
              : `/dashboard/interview-prep/${session.id}`;
            return (
              <Card key={session.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-semibold text-[#172554]">{session.job_title}</h2>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">{statusLabels[session.status]}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">{[session.company_name, typeLabels[session.interview_type], `${session.question_count} questions`].filter(Boolean).join(" · ")}</p>
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500"><CalendarDays className="h-3.5 w-3.5" />{displayDate(session.started_at || session.created_at)}{session.overall_score !== null ? ` · Score ${session.overall_score}/10` : ""}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={href}><Button variant="outline" size="sm" className="gap-1.5">{session.status === "completed" ? "View report" : "Continue"}<ArrowRight className="h-3.5 w-3.5" /></Button></Link>
                    <Link href={`/dashboard/interview-prep/new?from=${session.id}`}><Button variant="ghost" size="sm">Use setup again</Button></Link>
                    <Button variant="ghost" size="sm" disabled={busyId === session.id} onClick={() => void remove(session)} aria-label={`Delete ${session.job_title} interview`} className="text-red-600 hover:text-red-700"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {hasMore && <div className="flex justify-center pt-2"><Button variant="outline" disabled={loadingMore} onClick={() => void load(sessions.length, true)} className="gap-2">{loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}{loadingMore ? "Loading..." : "Load more sessions"}</Button></div>}
        </div>
      )}
    </div>
  );
}
