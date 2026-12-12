"use client";

import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import {
  RESUME_TEMPLATE_REGISTRY,
  type ResumeTemplateId,
} from "@/features/resume-studio/templates/registry";
import type { TemplateCollection } from "@/features/resume-studio/templates/types";
import { getNorthstarTheme } from "@/features/resume-studio/templates/northstar/themes";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

interface TemplateGalleryProps {
  selectedTemplateId: ResumeTemplateId;
  onSelectTemplate: (templateId: ResumeTemplateId) => void;
}

const CATEGORY_OPTIONS: Array<{ id: "all" | TemplateCollection; label: string }> = [
  { id: "all", label: "All (25)" },
  { id: "modern-professional", label: "Modern" },
  { id: "minimal-ats", label: "Minimal ATS" },
  { id: "corporate-executive", label: "Corporate" },
  { id: "creative-modern", label: "Creative" },
  { id: "student-technical", label: "Student & Tech" },
];

export function TemplateGallery({
  selectedTemplateId,
  onSelectTemplate,
}: TemplateGalleryProps) {
  const [category, setCategory] = useState<"all" | TemplateCollection>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RESUME_TEMPLATE_REGISTRY.filter((tpl) => {
      if (category !== "all" && tpl.collection !== category) return false;
      if (!q) return true;
      const theme = getNorthstarTheme(tpl.id as ResumeTemplateId);
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        theme.northstarLabel.toLowerCase().includes(q) ||
        tpl.targetRoles.some((role) => role.toLowerCase().includes(q))
      );
    });
  }, [category, query]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 25 templates (e.g. serif, ATS, student)..."
            aria-label="Search resume templates"
            className="h-9 pl-8 text-xs"
          />
        </div>
        <span className="shrink-0 text-[11px] font-medium text-slate-500">
          {filtered.length} of {RESUME_TEMPLATE_REGISTRY.length}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CATEGORY_OPTIONS.map((opt) => {
          const active = category === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCategory(opt.id)}
              aria-pressed={active}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? "border-[#7557E8] bg-[#F4F1FE] text-[#4C3AA3]"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
          No templates match your search.
        </p>
      ) : (
        <div className="grid max-h-[340px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tpl) => {
            const id = tpl.id as ResumeTemplateId;
            const theme = getNorthstarTheme(id);
            const selected = selectedTemplateId === id;

            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTemplate(id)}
                aria-pressed={selected}
                className={`group flex flex-col overflow-hidden rounded-lg border text-left transition-all ${
                  selected
                    ? "border-[#7557E8] bg-[#F4F1FE]/60 ring-1 ring-[#7557E8]"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                {/* Miniature visual thumbnail */}
                <div
                  className="relative flex h-20 w-full overflow-hidden border-b border-slate-100"
                  style={{
                    backgroundColor: theme.paper,
                    borderTop:
                      theme.borderAccent === "top"
                        ? `4px solid ${theme.accent}`
                        : undefined,
                    borderLeft:
                      theme.borderAccent === "left"
                        ? `6px solid ${theme.northstarClass === "template-17" ? "#18212b" : theme.accent}`
                        : undefined,
                    borderRight:
                      theme.borderAccent === "right"
                        ? `4px solid #dceae5`
                        : undefined,
                    borderBottom:
                      theme.borderAccent === "bottom"
                        ? `5px solid ${theme.accent}`
                        : undefined,
                  }}
                >
                  {theme.layout === "sidebar-masthead" ? (
                    <>
                      <div
                        className="h-full w-1/3 p-1.5"
                        style={{ backgroundColor: theme.headerBg || theme.soft }}
                      >
                        <div
                          className="h-1.5 w-3/4 rounded-full"
                          style={{
                            backgroundColor: theme.darkSidebar
                              ? "#ffffff"
                              : theme.accent,
                          }}
                        />
                        <div
                          className="mt-1 h-1 w-1/2 rounded-full opacity-60"
                          style={{
                            backgroundColor: theme.darkSidebar
                              ? "#e2d6f5"
                              : theme.muted,
                          }}
                        />
                        <div
                          className="mt-2 h-1 w-full rounded-full opacity-40"
                          style={{
                            backgroundColor: theme.darkSidebar
                              ? "#ffffff"
                              : theme.ink,
                          }}
                        />
                      </div>
                      <div className="flex-1 space-y-1.5 p-2">
                        <div
                          className="h-1.5 w-1/2 rounded-full"
                          style={{ backgroundColor: theme.accent }}
                        />
                        <div className="h-1 w-full rounded-full bg-slate-200" />
                        <div className="h-1 w-5/6 rounded-full bg-slate-200" />
                        <div className="mt-2 h-1.5 w-2/5 rounded-full bg-slate-300" />
                        <div className="h-1 w-4/5 rounded-full bg-slate-200" />
                      </div>
                    </>
                  ) : (
                    <div className="flex w-full flex-col p-2">
                      <div
                        className="mb-1.5 rounded px-1.5 py-1"
                        style={{
                          backgroundColor: theme.headerBg || "transparent",
                        }}
                      >
                        <div
                          className="h-2 w-1/2 rounded-full"
                          style={{
                            backgroundColor: theme.headerText
                              ? theme.headerText
                              : theme.ink,
                          }}
                        />
                        <div
                          className="mt-1 h-1 w-1/3 rounded-full"
                          style={{
                            backgroundColor: theme.headerText
                              ? "rgba(255,255,255,0.65)"
                              : theme.accent,
                          }}
                        />
                      </div>
                      <div className="grid flex-1 grid-cols-3 gap-1.5">
                        <div className="col-span-2 space-y-1">
                          <div
                            className="h-1 w-1/3 rounded-full"
                            style={{ backgroundColor: theme.accent }}
                          />
                          <div className="h-1 w-full rounded-full bg-slate-200" />
                          <div className="h-1 w-4/5 rounded-full bg-slate-200" />
                        </div>
                        <div
                          className="space-y-1 rounded p-1"
                          style={{ backgroundColor: theme.soft }}
                        >
                          <div
                            className="h-1 w-2/3 rounded-full"
                            style={{ backgroundColor: theme.accent }}
                          />
                          <div className="h-1 w-full rounded-full bg-slate-300/70" />
                          <div className="h-1 w-3/4 rounded-full bg-slate-300/70" />
                        </div>
                      </div>
                    </div>
                  )}

                  {selected && (
                    <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#7557E8] text-white">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>

                <div className="space-y-1 p-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11px] font-semibold text-[#172554]">
                      {tpl.name}
                    </span>
                    <Badge
                      variant={
                        tpl.atsClassification === "ats-first"
                          ? "success"
                          : "outline"
                      }
                      className="shrink-0 px-1.5 py-0 text-[9px]"
                    >
                      {tpl.atsClassification === "ats-first"
                        ? "ATS"
                        : theme.fontFamily === "serif"
                          ? "Serif"
                          : "Sans"}
                    </Badge>
                  </div>
                  <p className="truncate text-[10px] text-slate-500">
                    {theme.northstarLabel}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
