"use client";

import { useState } from "react";
import { ExternalLink, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  OFFICIAL_SOURCE_CATEGORIES,
  type OfficialSourceCategoryId,
} from "@/lib/opportunities/source-directory";

export function OfficialSourceDirectory() {
  const [activeId, setActiveId] = useState<OfficialSourceCategoryId>(
    OFFICIAL_SOURCE_CATEGORIES[0].id
  );

  const activeCategory =
    OFFICIAL_SOURCE_CATEGORIES.find((cat) => cat.id === activeId) ??
    OFFICIAL_SOURCE_CATEGORIES[0];

  return (
    <section aria-labelledby="official-sources-heading" className="min-w-0 space-y-3">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 id="official-sources-heading" className="text-base font-bold text-[#172554]">
            Official opportunity sources (India)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Browse verified link-out destinations across all six opportunity categories.
          </p>
        </div>
        <Badge variant="outline" className="w-fit shrink-0 text-[10px] text-slate-500">
          Link-out only
        </Badge>
      </div>

      {/* Horizontally scrollable 6-category tabs on mobile, wrapped on desktop */}
      <div
        role="tablist"
        aria-label="Opportunity source categories"
        className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin] sm:flex-wrap sm:overflow-visible"
      >
        {OFFICIAL_SOURCE_CATEGORIES.map((category) => {
          const isActive = category.id === activeCategory.id;
          return (
            <button
              key={category.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`source-panel-${category.id}`}
              id={`source-tab-${category.id}`}
              onClick={() => setActiveId(category.id)}
              className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? "border-[#172554] bg-[#172554] text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-[#172554]"
              }`}
            >
              {category.label}
            </button>
          );
        })}
      </div>

      {/* Active Category Panel */}
      <Card
        role="tabpanel"
        id={`source-panel-${activeCategory.id}`}
        aria-labelledby={`source-tab-${activeCategory.id}`}
        className="min-w-0 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm"
      >
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[#172554]">
                {activeCategory.label}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {activeCategory.description}
              </p>
            </div>
            {activeCategory.subtypes && (
              <div className="flex shrink-0 flex-wrap gap-1.5">
                {activeCategory.subtypes.map((subtype) => (
                  <Badge key={subtype} variant="sky" className="text-[10px]">
                    {subtype}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <ul className="grid gap-2.5 sm:grid-cols-2">
            {activeCategory.sources.map((source) => (
              <li
                key={source.id}
                className="min-w-0 rounded-lg border border-slate-200/80 bg-slate-50/60 p-3 transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-[#7557E8] hover:underline break-words [overflow-wrap:anywhere]"
                >
                  <span className="truncate">{source.name}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
                {source.note && (
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500 break-words [overflow-wrap:anywhere]">
                    {source.note}
                  </p>
                )}
              </li>
            ))}
          </ul>

          <p className="flex items-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            Automated ingestion remains disabled while source permissions are pending.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
