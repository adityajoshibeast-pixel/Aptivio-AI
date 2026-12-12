"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock, ChevronDown, ChevronUp, ExternalLink, MapPin } from "lucide-react";
import type { NormalizedOpportunity } from "@/lib/opportunities/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { OpportunitySaveButton } from "@/components/opportunities/opportunity-save-button";

interface OpportunityCardProps {
  opportunity: NormalizedOpportunity;
  saved: boolean;
  saving?: boolean;
  onToggleSave: () => void;
  showDetails?: boolean;
}

const PREVIEW_EXPAND_THRESHOLD = 140;

function formatSalary(job: NormalizedOpportunity): string | null {
  if (job.salaryMin === null && job.salaryMax === null) return null;
  const range = job.salaryMin !== null && job.salaryMax !== null
    ? `${job.salaryMin.toLocaleString()}–${job.salaryMax.toLocaleString()}`
    : (job.salaryMax ?? job.salaryMin)?.toLocaleString();
  return [job.salaryCurrency, range, job.salaryPeriod ? `/ ${job.salaryPeriod}` : null]
    .filter(Boolean)
    .join(" ");
}

function formatDeadline(expiresAt: string | null): { label: string; urgent: boolean } | null {
  if (!expiresAt) return null;
  const date = new Date(expiresAt);
  if (Number.isNaN(date.getTime())) return null;
  const diffDays = Math.ceil((date.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: "Expired", urgent: true };
  if (diffDays <= 3) return { label: diffDays === 0 ? "Due today" : `Due in ${diffDays}d`, urgent: true };
  const formatted = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return { label: `Due ${formatted}`, urgent: false };
}

function normalizeRemoteLabel(remote: string): string {
  const lower = remote.toLowerCase();
  if (lower.includes("worldwide") || lower.includes("anywhere")) return "Remote · Worldwide";
  if (lower.includes("india")) return "Remote · India";
  return remote.length > 26 ? `${remote.slice(0, 24).trim()}…` : remote;
}

export function OpportunityCard({
  opportunity: job,
  saved,
  saving = false,
  onToggleSave,
  showDetails = false,
}: OpportunityCardProps) {
  const [expanded, setExpanded] = useState(false);

  const providerName = job.provider === "himalayas"
    ? "Himalayas"
    : job.provider === "jobicy" ? "Jobicy" : "JobsForce India";

  const detailId = job.databaseId
    ? job.databaseId
    : job.provider === "jobicy" || job.provider === "himalayas"
      ? `${job.provider}:${job.externalId}`
      : null;
  const detailHref = detailId
    ? `/dashboard/opportunities/${encodeURIComponent(detailId)}`
    : null;

  const companyLabel = job.companyDisplayType === "agency_confidential"
    ? "Confidential client"
    : job.companyName || "Employer not provided";

  const salaryLabel = formatSalary(job);
  const deadline = formatDeadline(job.expiresAt);
  const previewText = (job.summary || job.description || "").trim();
  const canTogglePreview = !showDetails && previewText.length > PREVIEW_EXPAND_THRESHOLD;

  return (
    <Card className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm transition-colors hover:border-slate-300">
      <CardContent className="flex flex-1 min-w-0 flex-col p-4">
        {/* Top Row: Title, Org & Provider Badge */}
        <div className="flex min-w-0 items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-semibold leading-snug text-[#172554] break-words [overflow-wrap:anywhere] line-clamp-2">
              {detailHref
                ? <Link href={detailHref} className="hover:text-[#7557E8] hover:underline">{job.title}</Link>
                : job.title}
            </h3>
            <p className="mt-1 truncate text-xs font-medium text-slate-600" title={companyLabel}>
              {companyLabel}
            </p>
          </div>
          <Badge variant="demo" className="shrink-0 px-2 py-0.5 text-[10px] font-medium">
            {providerName}
          </Badge>
        </div>

        {/* Metadata Badges */}
        <div className="mt-3 flex min-w-0 flex-wrap items-center gap-1.5">
          {job.remoteEligibility && (
            <Badge
              variant="outline"
              className="max-w-full border-emerald-200 bg-emerald-50/80 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
            >
              <span className="truncate">{normalizeRemoteLabel(job.remoteEligibility)}</span>
            </Badge>
          )}
          {job.employmentType && (
            <Badge
              variant="outline"
              className="max-w-full border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
            >
              <span className="truncate">{job.employmentType}</span>
            </Badge>
          )}
          {job.experienceLevel && (
            <Badge
              variant="outline"
              className="max-w-full border-slate-200 bg-white px-2 py-0.5 text-[11px] font-normal text-slate-600"
            >
              <span className="truncate">{job.experienceLevel}</span>
            </Badge>
          )}
          {deadline && (
            <Badge
              variant="outline"
              className={`max-w-full gap-1 px-2 py-0.5 text-[11px] font-medium ${
                deadline.urgent
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              <CalendarClock className="h-3 w-3 shrink-0" />
              <span className="truncate">{deadline.label}</span>
            </Badge>
          )}
        </div>

        {/* Location & Compensation */}
        {(job.location || salaryLabel) && (
          <div className="mt-2.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {job.location && (
              <span className="inline-flex min-w-0 max-w-full items-center gap-1 text-slate-500">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate" title={job.location}>{job.location}</span>
              </span>
            )}
            {salaryLabel && (
              <span className="min-w-0 font-semibold text-[#7557E8] break-words [overflow-wrap:anywhere]">
                {salaryLabel}
              </span>
            )}
          </div>
        )}

        {/* Description Preview with Show More / Show Less */}
        {!showDetails && previewText && (
          <div className="mt-3 min-w-0">
            <p
              className={`text-xs leading-relaxed text-slate-600 break-words [overflow-wrap:anywhere] ${
                expanded ? "whitespace-pre-line" : "line-clamp-2"
              }`}
            >
              {expanded && job.description ? job.description : previewText}
            </p>
            {canTogglePreview && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-medium text-[#7557E8] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7557E8] focus-visible:ring-offset-1 rounded"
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

        {/* Full Description (Detail Page) */}
        {showDetails && job.description && (
          <div className="mt-5 min-w-0 border-t border-slate-100 pt-4">
            <h2 className="text-sm font-semibold text-[#172554]">Opportunity details</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600 break-words [overflow-wrap:anywhere]">
              {job.description}
            </p>
          </div>
        )}

        {/* Footer: Attribution & Actions */}
        <div className="mt-auto min-w-0 space-y-2.5 border-t border-slate-100 pt-3">
          <a
            href={job.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-w-0 max-w-full items-center gap-1 text-[11px] text-slate-400 hover:text-[#172554] hover:underline"
            title={job.attributionText}
          >
            <span className="truncate">{job.attributionText}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <OpportunitySaveButton
                opportunityId={job.databaseId || null}
                saved={saved}
                saving={saving}
                onToggle={onToggleSave}
              />
              {detailHref && !showDetails && (
                <Link
                  href={detailHref}
                  className="text-xs font-medium text-[#7557E8] hover:underline"
                >
                  Details
                </Link>
              )}
            </div>
            <a
              href={job.applicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-[#172554] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1e326c]"
            >
              Apply <ExternalLink className="ml-1.5 h-3 w-3" />
            </a>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
