"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, ChevronDown, ChevronUp, ExternalLink, Loader2, MapPin, RefreshCw, Sparkles } from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import type { NormalizedOpportunity } from "@/lib/opportunities/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface RecommendationsResponse {
  jobs: NormalizedOpportunity[];
  basedOn: { country: string; skills: string[] };
}

const MAX_VISIBLE = 6;
const PREVIEW_EXPAND_THRESHOLD = 130;

function providerLabel(provider: NormalizedOpportunity["provider"]): string {
  if (provider === "himalayas") return "Himalayas";
  if (provider === "jobicy") return "Jobicy";
  return "JobsForce India";
}

function RecommendedCard({ job }: { job: NormalizedOpportunity }) {
  const [expanded, setExpanded] = useState(false);
  const previewText = (job.summary || "").trim();
  const canToggle = previewText.length > PREVIEW_EXPAND_THRESHOLD;

  return (
    <Card className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm transition-colors hover:border-slate-300">
      <CardContent className="flex flex-1 min-w-0 flex-col p-4">
        <div className="flex min-w-0 items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold leading-snug text-[#172554] break-words [overflow-wrap:anywhere] line-clamp-2">
              {job.title}
            </h3>
            <p className="mt-1 truncate text-xs font-medium text-slate-600">
              {job.companyName || "Employer not provided"}
            </p>
          </div>
          <Badge variant="demo" className="shrink-0 px-2 py-0.5 text-[10px]">
            {providerLabel(job.provider)}
          </Badge>
        </div>

        {(job.location || job.employmentType || job.remoteEligibility) && (
          <div className="mt-2.5 flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
            {job.remoteEligibility && (
              <Badge variant="outline" className="border-emerald-200 bg-emerald-50/80 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                Remote
              </Badge>
            )}
            {job.employmentType && (
              <Badge variant="outline" className="border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] text-slate-600">
                {job.employmentType}
              </Badge>
            )}
            {job.location && (
              <span className="inline-flex min-w-0 max-w-full items-center gap-1">
                <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                <span className="truncate">{job.location}</span>
              </span>
            )}
          </div>
        )}

        {previewText && (
          <div className="mt-2.5 min-w-0">
            <p
              className={`text-xs leading-relaxed text-slate-600 break-words [overflow-wrap:anywhere] ${
                expanded ? "whitespace-pre-line" : "line-clamp-2"
              }`}
            >
              {previewText}
            </p>
            {canToggle && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-medium text-[#7557E8] hover:underline"
              >
                {expanded ? (
                  <>Show less <ChevronUp className="h-3 w-3" /></>
                ) : (
                  <>Show more <ChevronDown className="h-3 w-3" /></>
                )}
              </button>
            )}
          </div>
        )}

        <div className="mt-auto flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <a
            href={job.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-w-0 max-w-[60%] items-center gap-1 text-[11px] text-slate-400 hover:text-[#172554] hover:underline"
            title={job.attributionText}
          >
            <span className="truncate">{job.attributionText}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
          <a
            href={job.applicationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-[#172554] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#1e326c]"
          >
            Apply <ExternalLink className="ml-1 h-3 w-3" />
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

export function RecommendedOpportunities() {
  const [data, setData] = useState<RecommendationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await authorizedFetch<RecommendationsResponse>("/api/opportunities/recommendations");
      setData(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load recommendations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const jobs = data?.jobs.slice(0, MAX_VISIBLE) ?? [];
  const basis = data?.basedOn;
  const basisLabel = basis
    ? [basis.country, basis.skills.length ? basis.skills.slice(0, 3).join(", ") : null]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    <section aria-labelledby="recommendations-heading" className="min-w-0 space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 id="recommendations-heading" className="flex items-center gap-2 text-base font-bold text-[#172554]">
            <Sparkles className="h-4 w-4 shrink-0 text-[#7557E8]" /> Recommended for you
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 break-words [overflow-wrap:anywhere]">
            Matches based on your profile country and saved skills{basisLabel ? ` (${basisLabel})` : ""}.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading} className="w-fit shrink-0">
          {loading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="flex min-h-28 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-xs text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#7557E8]" /> Building recommendations...
        </div>
      ) : error ? (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
          <button type="button" className="shrink-0 font-medium underline" onClick={() => void load()}>Try again</button>
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
          No recommendations yet. Add skills to your profile to improve matching.
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {jobs.map((job) => (
            <RecommendedCard key={`${job.provider}:${job.externalId}`} job={job} />
          ))}
        </div>
      )}
    </section>
  );
}
