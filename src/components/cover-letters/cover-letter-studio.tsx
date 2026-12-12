"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarDays,
  Copy,
  FileText,
  Loader2,
  Mail,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CoverLetterRecord, CoverLetterStatus } from "@/types";

const statusLabels: Record<CoverLetterStatus, string> = {
  draft: "Draft",
  ready: "Ready",
  submitted: "Submitted",
  archived: "Archived",
};

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function CoverLetterStudio() {
  const [letters, setLetters] = useState<CoverLetterRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadSequence = useRef(0);

  const load = useCallback(async (offset = 0, append = false) => {
    const requestId = ++loadSequence.current;
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (debouncedSearch) params.set("q", debouncedSearch);
    params.set("limit", "50");
    params.set("offset", String(offset));
    try {
      const data = await authorizedFetch<{ coverLetters: CoverLetterRecord[]; hasMore: boolean }>(
        `/api/cover-letters?${params.toString()}`
      );
      if (requestId !== loadSequence.current) return;
      setLetters((current) => append ? [...current, ...data.coverLetters] : data.coverLetters);
      setHasMore(data.hasMore);
    } catch (err) {
      if (requestId !== loadSequence.current) return;
      setError(err instanceof ApiError ? err.message : "Failed to load cover letters.");
    } finally {
      if (requestId === loadSequence.current) {
        setLoadingMore(false);
        setLoading(false);
      }
    }
  }, [status, from, to, debouncedSearch]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);
  useEffect(() => { void load(0); }, [load]);

  const duplicate = async (id: string) => {
    setBusyId(id);
    setError("");
    try {
      await authorizedFetch(`/api/cover-letters/${id}/duplicate`, { method: "POST" });
      await load(0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to duplicate cover letter.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (letter: CoverLetterRecord) => {
    if (!window.confirm(`Delete “${letter.title}”? This cannot be undone.`)) return;
    setBusyId(letter.id);
    setError("");
    try {
      await authorizedFetch(`/api/cover-letters/${letter.id}`, { method: "DELETE" });
      setLetters((current) => current.filter((item) => item.id !== letter.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete cover letter.");
    } finally {
      setBusyId(null);
    }
  };

  const filtersActive = Boolean(search.trim() || status || from || to);
  const loadMore = () => { void load(letters.length, true); };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#172554]">Cover Letter Studio</h1>
          <p className="mt-1 text-sm text-slate-500">Create, personalize, and refine accurate cover letters for each role.</p>
        </div>
        <Link href="/dashboard/cover-letters/new">
          <Button variant="violet" className="gap-2"><Plus className="h-4 w-4" />Create Cover Letter</Button>
        </Link>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative sm:col-span-2">
            <span className="sr-only">Search letters</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, company, or role" className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15" />
          </label>
          <label>
            <span className="sr-only">Filter by status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-[#7557E8]">
              <option value="">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="sr-only">Created from</span>
              <input aria-label="Created from" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-600 outline-none focus:border-[#7557E8]" />
            </label>
            <label>
              <span className="sr-only">Created to</span>
              <input aria-label="Created to" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-600 outline-none focus:border-[#7557E8]" />
            </label>
          </div>
        </CardContent>
      </Card>

      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div>}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" />Loading cover letters...</div>
      ) : letters.length === 0 && !filtersActive ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F4F1FE] text-[#7557E8]"><Mail className="h-6 w-6" /></div>
            <h2 className="mt-4 text-lg font-semibold text-[#172554]">Start with your first cover letter</h2>
            <p className="mt-1 max-w-md text-sm text-slate-500">Generate a tailored draft using your saved career information, then review and edit every detail before saving.</p>
            <Link href="/dashboard/cover-letters/new" className="mt-5"><Button variant="violet" className="gap-2"><Plus className="h-4 w-4" />Create Cover Letter</Button></Link>
          </CardContent>
        </Card>
      ) : letters.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-slate-500">No letters match these filters. Try a different search or date range.</CardContent></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {letters.map((letter) => (
            <Card key={letter.id} className="overflow-hidden">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <CardTitle className="truncate">{letter.title}</CardTitle>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">{statusLabels[letter.status]}</span>
                </div>
                <CardDescription className="truncate">{[letter.job_title, letter.company_name].filter(Boolean).join(" · ") || "No job details"}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-1.5 text-xs text-slate-500">
                  <p className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />Created {formatDate(letter.created_at)}</p>
                  <p className="flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" />Updated {formatDate(letter.updated_at)}</p>
                </div>
                <Link href={`/dashboard/cover-letters/${letter.id}`} className="mt-4 block"><Button variant="outline" className="w-full">Open and Edit</Button></Link>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Button variant="ghost" size="sm" disabled={busyId === letter.id} onClick={() => void duplicate(letter.id)} className="gap-1.5">
                    {busyId === letter.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}Duplicate
                  </Button>
                  <Button variant="ghost" size="sm" disabled={busyId === letter.id} onClick={() => void remove(letter)} className="gap-1.5 text-red-600 hover:text-red-700"><Trash2 className="h-3.5 w-3.5" />Delete</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {!loading && hasMore && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={loadMore} disabled={loadingMore} className="gap-2">
            {loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {loadingMore ? "Loading..." : "Load more"}
          </Button>
        </div>
      )}
    </div>
  );
}
