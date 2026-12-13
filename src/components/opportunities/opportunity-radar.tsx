"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bookmark,
  BriefcaseBusiness,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { authorizedFetch, ApiError } from "@/lib/api-client";
import type { NormalizedOpportunity, OpportunitySearchResult } from "@/lib/opportunities/types";
import {
  buildOpportunitySearchParams,
  mergeOpportunityPages,
  mergeSavedIds,
  type OpportunitySort,
} from "@/lib/opportunities/radar-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";

const fieldClass =
  "h-9 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15";

const labelClass = "mb-1 block text-[11px] font-medium text-slate-500";

export function OpportunityRadar() {
  const [keyword, setKeyword] = useState("");
  const [provider, setProvider] = useState("");
  const [country, setCountry] = useState("India");
  const [category, setCategory] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [remoteEligibility, setRemoteEligibility] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [sort, setSort] = useState<OpportunitySort>("newest");
  const [showFilters, setShowFilters] = useState(false);

  const [jobs, setJobs] = useState<NormalizedOpportunity[]>([]);
  const [providerStatuses, setProviderStatuses] = useState<OpportunitySearchResult["providerStatuses"]>({
    jobicy: "disabled",
    himalayas: "disabled",
    jobsforce_india: "disabled",
  });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const [stale, setStale] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const firstLoad = useRef(false);
  const requestSeq = useRef(0);

  const attemptedProviders = Object.values(providerStatuses).filter((status) => status !== "disabled");
  const allProvidersUnavailable = attemptedProviders.length > 0 &&
    attemptedProviders.every((status) => status === "unavailable");

  const activeFilterCount = useMemo(() => {
    return [
      country !== "India" ? country.trim() : "",
      category.trim(),
      employmentType,
      remoteEligibility,
      experienceLevel.trim(),
      provider,
    ].filter(Boolean).length;
  }, [category, country, employmentType, experienceLevel, provider, remoteEligibility]);

  const hasAnyFilter = Boolean(keyword.trim() || activeFilterCount > 0 || sort !== "newest");

  const resetFilters = () => {
    setKeyword("");
    setCountry("India");
    setCategory("");
    setEmploymentType("");
    setRemoteEligibility("");
    setExperienceLevel("");
    setProvider("");
    setSort("newest");
  };

  const load = useCallback(async (mode: "reset" | "append" = "reset") => {
    if (mode === "append" && !nextCursor) return;
    const append = mode === "append";
    const seq = requestSeq.current + 1;
    requestSeq.current = seq;
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError(null);
    setSaveError(null);
    try {
      const params = buildOpportunitySearchParams({
        keyword,
        provider,
        country,
        category,
        employmentType,
        remoteEligibility,
        experienceLevel,
        sort,
      }, append ? nextCursor : null);
      const result = await authorizedFetch<OpportunitySearchResult & { cached?: boolean }>(`/api/opportunities?${params}`);
      if (requestSeq.current !== seq) return;
      setJobs((current) => append ? mergeOpportunityPages(current, result.jobs) : result.jobs);
      setProviderStatuses(result.providerStatuses);
      setStale(result.stale);
      setNextCursor(result.hasMore ? result.nextCursor : null);
      const databaseIds = result.jobs
        .map((job) => job.databaseId)
        .filter((id): id is string => Boolean(id));
      if (databaseIds.length === 0) {
        if (!append) setSavedIds(new Set());
      } else {
        try {
          const query = new URLSearchParams({ ids: databaseIds.join(",") });
          const saved = await authorizedFetch<{ savedIds: string[] }>(`/api/opportunities/saved?${query}`);
          if (requestSeq.current !== seq) return;
          setSavedIds((current) => append
            ? mergeSavedIds(current, saved.savedIds)
            : new Set(saved.savedIds));
        } catch (savedError) {
          if (requestSeq.current !== seq) return;
          if (!append) setSavedIds(new Set());
          setSaveError(savedError instanceof ApiError
            ? savedError.message
            : "Unable to load saved status.");
        }
      }
    } catch (err) {
      if (requestSeq.current !== seq) return;
      setError(err instanceof ApiError ? err.message : "Failed to load opportunities.");
      if (!append) setJobs([]);
    } finally {
      if (requestSeq.current === seq) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [
    category,
    country,
    employmentType,
    experienceLevel,
    keyword,
    nextCursor,
    provider,
    remoteEligibility,
    sort,
  ]);

  const toggleSaved = useCallback(async (job: NormalizedOpportunity) => {
    const canSaveExternal = job.provider === "jobicy" || job.provider === "himalayas";
    const requestId = job.databaseId
      ? job.databaseId
      : canSaveExternal && job.externalId
        ? `${job.provider}:${job.externalId}`
        : null;
    if (!requestId) return;

    const cardKey = `${job.provider}:${job.externalId}`;
    const wasSaved = Boolean(job.databaseId && savedIds.has(job.databaseId));
    setSaveError(null);
    setSavingIds((current) => new Set(current).add(cardKey));
    try {
      const result = await authorizedFetch<{ saved: boolean; opportunityId?: string }>(
        `/api/opportunities/${encodeURIComponent(requestId)}/save`,
        {
          method: wasSaved ? "DELETE" : "POST",
        }
      );

      const resolvedId = result.opportunityId || job.databaseId;
      if (!wasSaved && resolvedId) {
        setJobs((current) =>
          current.map((item) =>
            item.provider === job.provider && item.externalId === job.externalId
              ? { ...item, databaseId: resolvedId }
              : item
          )
        );
        setSavedIds((current) => {
          const next = new Set(current);
          next.add(resolvedId);
          return next;
        });
      } else if (wasSaved && job.databaseId) {
        setSavedIds((current) => {
          const next = new Set(current);
          next.delete(job.databaseId!);
          return next;
        });
      }
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : "Unable to update saved opportunity.");
    } finally {
      setSavingIds((current) => {
        const next = new Set(current);
        next.delete(cardKey);
        return next;
      });
    }
  }, [savedIds]);

  useEffect(() => {
    if (firstLoad.current) return;
    firstLoad.current = true;
    void load();
  }, [load]);

  useEffect(() => {
    setNextCursor(null);
  }, [keyword, provider, country, category, employmentType, remoteEligibility, experienceLevel, sort]);

  return (
    <div className="min-w-0 space-y-4">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Badge variant="sky" className="text-[11px]">
            <BriefcaseBusiness className="h-3 w-3" /> Opportunity Radar
          </Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#172554]">
            Discover opportunities
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live listings from approved external providers with direct source links.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button asChild type="button" variant="outline" size="sm">
            <Link href="/dashboard/opportunities/saved">
              <Bookmark className="mr-1.5 h-3.5 w-3.5" /> Saved
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void load("reset")}
            disabled={loading}
          >
            {loading
              ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
            Refresh
          </Button>
        </div>
      </div>

      {/* Search & Filters Card */}
      <Card className="min-w-0 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm">
        <CardContent className="space-y-3 p-3.5 sm:p-4">
          {/* Primary Search Row */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void load("reset");
                }}
                placeholder="Search by role, title, or keyword..."
                aria-label="Keyword or role"
                className="h-9 w-full min-w-0 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15"
              />
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as OpportunitySort)}
                aria-label="Sort results"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-[#7557E8]"
              >
                <option value="newest">Newest</option>
                <option value="salary">Salary</option>
                <option value="title">Title A–Z</option>
              </select>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowFilters((prev) => !prev)}
                className="h-9 px-3 text-xs md:hidden"
                aria-expanded={showFilters}
              >
                <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#7557E8] px-1 text-[10px] font-semibold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={() => void load("reset")}
                disabled={loading}
                className="h-9 bg-[#172554] px-4 text-xs font-semibold text-white hover:bg-[#1e326c]"
              >
                {loading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                Search
              </Button>
            </div>
          </div>

          {/* Filter Grid: always visible on md+, collapsible on mobile */}
          <div
            className={`grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 ${
              showFilters ? "grid" : "hidden md:grid"
            }`}
          >
            <div className="min-w-0">
              <label htmlFor="radar-country" className={labelClass}>Country</label>
              <input
                id="radar-country"
                value={country}
                onChange={(event) => setCountry(event.target.value)}
                placeholder="India"
                className={fieldClass}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="radar-category" className={labelClass}>Category</label>
              <input
                id="radar-category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                placeholder="e.g. Engineering"
                className={fieldClass}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="radar-employment" className={labelClass}>Type</label>
              <select
                id="radar-employment"
                value={employmentType}
                onChange={(event) => setEmploymentType(event.target.value)}
                className={fieldClass}
              >
                <option value="">All types</option>
                <option value="Full Time">Full time</option>
                <option value="Part Time">Part time</option>
                <option value="Contractor">Contract</option>
                <option value="Intern">Internship</option>
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="radar-remote" className={labelClass}>Remote</label>
              <select
                id="radar-remote"
                value={remoteEligibility}
                onChange={(event) => setRemoteEligibility(event.target.value)}
                className={fieldClass}
              >
                <option value="">Any eligibility</option>
                <option value="india">India eligible</option>
                <option value="worldwide">Worldwide</option>
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="radar-experience" className={labelClass}>Experience</label>
              <input
                id="radar-experience"
                value={experienceLevel}
                onChange={(event) => setExperienceLevel(event.target.value)}
                placeholder="e.g. Entry"
                className={fieldClass}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="radar-provider" className={labelClass}>Provider</label>
              <select
                id="radar-provider"
                value={provider}
                onChange={(event) => setProvider(event.target.value)}
                className={fieldClass}
              >
                <option value="">All providers</option>
                <option value="jobicy">Jobicy</option>
                <option value="himalayas">Himalayas</option>
                {providerStatuses.jobsforce_india === "ok" && (
                  <option value="jobsforce_india">JobsForce India</option>
                )}
              </select>
            </div>
          </div>

          {hasAnyFilter && (
            <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
              <span>
                {activeFilterCount > 0
                  ? `${activeFilterCount} active filter${activeFilterCount === 1 ? "" : "s"}`
                  : "Search query active"}
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-medium text-[#7557E8] hover:underline"
              >
                <RotateCcw className="h-3 w-3" /> Reset filters
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Alerts */}
      {stale && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>One or more providers are temporarily unavailable. Showing available results.</span>
        </div>
      )}
      {saveError && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          {saveError}
        </div>
      )}

      {/* Results Area */}
      {loading ? (
        <div className="flex min-h-44 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#7557E8]" /> Loading opportunities...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 break-words [overflow-wrap:anywhere]">
          {error}
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-[#172554]">
            {allProvidersUnavailable
              ? "Opportunity sources are temporarily unavailable."
              : "No active opportunities matched these filters."}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {allProvidersUnavailable
              ? "Please try again shortly."
              : "Try broadening your keyword, location, or employment type."}
          </p>
          {hasAnyFilter && !allProvidersUnavailable && (
            <Button type="button" variant="outline" size="sm" onClick={resetFilters} className="mt-4">
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <div className="min-w-0 space-y-3">
          <p className="text-xs font-medium text-slate-500">
            Showing {jobs.length} {jobs.length === 1 ? "opportunity" : "opportunities"}
          </p>

          <div className="grid min-w-0 grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {jobs.map((job) => (
              <OpportunityCard
                key={`${job.provider}:${job.externalId}`}
                opportunity={job}
                saved={Boolean(job.databaseId && savedIds.has(job.databaseId))}
                saving={savingIds.has(`${job.provider}:${job.externalId}`)}
                onToggleSave={() => void toggleSaved(job)}
              />
            ))}
          </div>

          {nextCursor && (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void load("append")}
                disabled={loadingMore}
              >
                {loadingMore
                  ? <><Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Loading...</>
                  : "Load more opportunities"}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
