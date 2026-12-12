"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { authorizedFetch, ApiError } from "@/lib/api-client";
import { getFirebaseAuth } from "@/lib/firebase";
import { createDefaultResumeData } from "@/lib/resume/defaults";
import {
  getCanonicalResumeTemplateId,
} from "@/features/resume-studio/templates/registry";
import { ResumeTemplateRenderer } from "@/features/resume-studio/templates/renderer";
import { TemplateGallery } from "@/components/resumes/template-gallery";
import { ResumePreviewFrame } from "@/components/resumes/preview-frame";
import { CanvaTemplateStudio } from "@/components/resumes/canva-template-studio";
import { CANVA_RESUME_STUDIO_ENABLED } from "@/lib/canva/feature-flags";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ResumeData, ResumeRecord } from "@/types";

interface Props {
  resumeId?: string;
}

interface SectionFinding {
  section: string;
  status: "strong" | "needs-work" | "missing";
  finding: string;
}

interface ResumeAnalysisResult {
  overallAssessment: string;
  sectionFindings: SectionFinding[];
  strengths: string[];
  missingInformation: string[];
  suggestions: string[];
}

interface UserSkillItem {
  id: string;
  display_name: string;
  proficiency_level: string;
  years_of_experience: number | null;
}

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

const textAreaClass =
  "min-h-24 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15";
const selectClass =
  "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15";
const DEBOUNCE_MS = 1000;

function getResumeSnapshot(
  title: string,
  templateId: string,
  targetRole: string,
  data: ResumeData
) {
  return JSON.stringify({ title, templateId, targetRole, data });
}

function getFindingBadgeStyle(status: SectionFinding["status"]) {
  if (status === "strong") {
    return { variant: "success" as const, label: "Strong", className: "" };
  }
  if (status === "needs-work") {
    return { variant: "demo" as const, label: "Needs work", className: "" };
  }
  return {
    variant: "outline" as const,
    label: "Missing",
    className: "border-red-200 bg-red-50 text-red-700",
  };
}

export function ResumeEditor({ resumeId }: Props) {
  const router = useRouter();
  const [resume, setResume] = useState<ResumeRecord | null>(null);
  const [title, setTitle] = useState("Untitled Resume");
  const [templateId, setTemplateId] = useState<string>("executive-edge");
  const [targetRole, setTargetRole] = useState("");
  const [data, setData] = useState<ResumeData>(createDefaultResumeData());
  const [loading, setLoading] = useState(Boolean(resumeId));
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [savedAt, setSavedAt] = useState("");
  const [saveError, setSaveError] = useState("");
  const [error, setError] = useState("");
  const [generating, setGenerating] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [analysis, setAnalysis] = useState<ResumeAnalysisResult | null>(null);
  const [jobDescription, setJobDescription] = useState("");
  const [mobilePane, setMobilePane] = useState<"edit" | "preview">("edit");
  const [hasAvatar, setHasAvatar] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loadingAvatar, setLoadingAvatar] = useState(true);

  // Structured skill editor state
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillProficiency, setNewSkillProficiency] = useState("");
  const [newSkillYears, setNewSkillYears] = useState("");
  const [skillMessage, setSkillMessage] = useState("");
  const [skillError, setSkillError] = useState("");
  const [importingSkills, setImportingSkills] = useState(false);

  // Refs for race-free debounced autosave & queueing
  const mountedRef = useRef(true);
  const initializedRef = useRef(!resumeId);
  const dirtyRef = useRef(false);
  const inFlightRef = useRef(false);
  const queuedRef = useRef(false);
  const activeSavePromiseRef = useRef<Promise<ResumeRecord | null> | null>(null);
  const editVersionRef = useRef(0);
  const lastSavedSnapshotRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const resumeRef = useRef<ResumeRecord | null>(null);
  const latestPayloadRef = useRef({ title, templateId, targetRole, data });

  latestPayloadRef.current = { title, templateId, targetRole, data };

  const selectedTemplateId =
    getCanonicalResumeTemplateId(templateId) || "executive-edge";

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!resumeId) {
      initializedRef.current = true;
      lastSavedSnapshotRef.current = getResumeSnapshot(
        latestPayloadRef.current.title,
        latestPayloadRef.current.templateId,
        latestPayloadRef.current.targetRole,
        latestPayloadRef.current.data
      );
      setLoading(false);
      return;
    }

    let cancelled = false;
    initializedRef.current = false;
    setLoading(true);
    setError("");
    authorizedFetch<{ resume: ResumeRecord }>(`/api/resumes/${resumeId}`)
      .then(({ resume: loaded }) => {
        if (cancelled) return;
        resumeRef.current = loaded;
        setResume(loaded);
        setTitle(loaded.title);
        setTemplateId(loaded.template_id);
        setTargetRole(loaded.target_role || "");
        setData(loaded.resume_data);
        latestPayloadRef.current = {
          title: loaded.title,
          templateId: loaded.template_id,
          targetRole: loaded.target_role || "",
          data: loaded.resume_data,
        };
        lastSavedSnapshotRef.current = getResumeSnapshot(
          loaded.title,
          loaded.template_id,
          loaded.target_role || "",
          loaded.resume_data
        );
        dirtyRef.current = false;
        setSaveState("idle");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError ? err.message : "Failed to load resume."
        );
      })
      .finally(() => {
        if (cancelled) return;
        initializedRef.current = true;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [resumeId]);

  const performSave = useCallback(
    async (options?: { force?: boolean }): Promise<ResumeRecord | null> => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      if (resumeId && !resumeRef.current) {
        if (mountedRef.current) {
          setSaveState("error");
          setSaveError(
            "This resume could not be loaded. Reload the page before saving."
          );
        }
        return null;
      }

      // If a save is already in progress, queue a follow-up and wait for the loop to drain.
      if (inFlightRef.current) {
        queuedRef.current = true;
        if (activeSavePromiseRef.current) {
          return activeSavePromiseRef.current;
        }
      }

      const runLoop = async (): Promise<ResumeRecord | null> => {
        inFlightRef.current = true;
        let lastResult: ResumeRecord | null = resumeRef.current;
        let shouldContinue = true;

        try {
          while (shouldContinue) {
            queuedRef.current = false;
            const current = latestPayloadRef.current;
            const snapshot = getResumeSnapshot(
              current.title,
              current.templateId,
              current.targetRole,
              current.data
            );

            // Skip network write if nothing changed and not forced for initial creation
            if (
              !options?.force &&
              resumeRef.current?.id &&
              snapshot === lastSavedSnapshotRef.current &&
              !dirtyRef.current
            ) {
              break;
            }
            options = undefined;

            const versionAtStart = editVersionRef.current;
            const payload = {
              title: current.title,
              templateId: current.templateId,
              targetRole: current.targetRole || null,
              resumeData: current.data,
            };

            if (mountedRef.current) {
              setSaveState("saving");
              setSaveError("");
            }

            const controller = new AbortController();
            abortControllerRef.current = controller;

            try {
              const targetResume = resumeRef.current;
              const result = targetResume?.id
                ? await authorizedFetch<{ resume: ResumeRecord }>(
                    `/api/resumes/${targetResume.id}`,
                    {
                      method: "PATCH",
                      body: JSON.stringify(payload),
                      signal: controller.signal,
                    }
                  )
                : await authorizedFetch<{ resume: ResumeRecord }>(
                    "/api/resumes",
                    {
                      method: "POST",
                      body: JSON.stringify(payload),
                      signal: controller.signal,
                    }
                  );

              abortControllerRef.current = null;
              resumeRef.current = result.resume;
              lastResult = result.resume;
              lastSavedSnapshotRef.current = snapshot;

              if (!targetResume?.id && typeof window !== "undefined") {
                window.history.replaceState(
                  null,
                  "",
                  `/dashboard/resumes/${result.resume.id}`
                );
              }

              if (mountedRef.current) {
                setResume(result.resume);
              }

              // Check if newer edits occurred while this save request was in flight
              if (
                queuedRef.current ||
                editVersionRef.current !== versionAtStart
              ) {
                shouldContinue = mountedRef.current;
              } else {
                dirtyRef.current = false;
                shouldContinue = false;
                if (mountedRef.current) {
                  setSaveState("saved");
                  setSavedAt(
                    new Date().toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  );
                }
              }
            } catch (err) {
              abortControllerRef.current = null;
              if (
                err instanceof DOMException &&
                err.name === "AbortError"
              ) {
                return null;
              }
              dirtyRef.current = true;
              if (mountedRef.current) {
                setSaveState("error");
                setSaveError(
                  err instanceof ApiError
                    ? err.message
                    : "Failed to save resume."
                );
              }
              return null;
            }
          }
          return lastResult;
        } finally {
          inFlightRef.current = false;
          activeSavePromiseRef.current = null;
        }
      };

      const promise = runLoop();
      activeSavePromiseRef.current = promise;
      return promise;
    },
    [resumeId]
  );

  // Schedule debounced autosave whenever content changes
  useEffect(() => {
    if (!initializedRef.current) return;
    const snapshot = getResumeSnapshot(title, templateId, targetRole, data);
    if (snapshot === lastSavedSnapshotRef.current) return;

    dirtyRef.current = true;
    editVersionRef.current += 1;
    setSaveState((prev) => (prev === "saving" ? "saving" : "dirty"));
    setSaveError("");

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    if (inFlightRef.current) {
      queuedRef.current = true;
      return;
    }

    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void performSave();
    }, DEBOUNCE_MS);
  }, [title, templateId, targetRole, data, performSave]);

  useEffect(() => {
    let cancelled = false;
    setLoadingAvatar(true);
    authorizedFetch<{ hasAvatar: boolean; avatarUrl: string | null }>(
      "/api/profile/avatar"
    )
      .then((res) => {
        if (cancelled) return;
        setHasAvatar(Boolean(res.hasAvatar && res.avatarUrl));
        setAvatarUrl(res.avatarUrl);
      })
      .catch(() => {
        if (cancelled) return;
        setHasAvatar(false);
        setAvatarUrl(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingAvatar(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current || inFlightRef.current) {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const generate = async () => {
    if (!targetRole.trim()) {
      setError("Enter a target role before generating.");
      return;
    }
    setGenerating(true);
    setError("");
    try {
      const result = await authorizedFetch<{
        resumeData: ResumeData;
        missingInformation: string[];
      }>("/api/resumes/generate", {
        method: "POST",
        body: JSON.stringify({ title, targetRole, templateId }),
      });
      setData(result.resumeData);
      if (result.missingInformation.length) {
        setError(
          `Review missing information: ${result.missingInformation.join(", ")}`
        );
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to generate resume."
      );
    } finally {
      setGenerating(false);
    }
  };

  const analyze = async () => {
    setAnalyzing(true);
    setError("");
    try {
      const result = await authorizedFetch<{
        analysis: ResumeAnalysisResult;
      }>("/api/resumes/analyze", {
        method: "POST",
        body: JSON.stringify({ resumeData: data, targetRole, jobDescription }),
      });
      setAnalysis(result.analysis);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to analyze resume."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const exportPdf = async () => {
    setExporting(true);
    setError("");
    try {
      let targetResume = resumeRef.current;
      // Flush any unsaved or in-flight edits before exporting PDF
      if (!targetResume?.id || dirtyRef.current || inFlightRef.current) {
        targetResume = await performSave({ force: !targetResume?.id });
        if (!targetResume?.id) {
          setError("Save failed. Please resolve the error before exporting.");
          return;
        }
      }

      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Signed-in session required.");
      const token = await user.getIdToken();
      const response = await fetch(`/api/resumes/${targetResume.id}/export`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Failed to export resume.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${
        title
          .replace(/[^a-z0-9-_ ]/gi, "")
          .trim()
          .replace(/\s+/g, "-") || "resume"
      }.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to export resume."
      );
    } finally {
      setExporting(false);
    }
  };

  const updatePersonal = (
    field: keyof ResumeData["personalDetails"],
    value: string
  ) => {
    setData((current) => ({
      ...current,
      personalDetails: { ...current.personalDetails, [field]: value },
    }));
  };

  const addSkill = () => {
    const trimmed = newSkillName.trim();
    setSkillMessage("");
    setSkillError("");
    if (!trimmed) {
      setSkillError("Enter a skill name.");
      return;
    }
    const exists = data.skills.some(
      (skill) => skill.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setSkillError(`"${trimmed}" is already added.`);
      return;
    }
    const parsedYears =
      newSkillYears.trim() === "" ? null : Number(newSkillYears);
    if (
      parsedYears !== null &&
      (!Number.isFinite(parsedYears) || parsedYears < 0 || parsedYears > 60)
    ) {
      setSkillError("Years of experience must be between 0 and 60.");
      return;
    }
    setData((current) => ({
      ...current,
      skills: [
        ...current.skills,
        {
          name: trimmed,
          proficiency: newSkillProficiency.trim(),
          years: parsedYears,
        },
      ],
    }));
    setNewSkillName("");
    setNewSkillProficiency("");
    setNewSkillYears("");
  };

  const removeSkill = (name: string) => {
    setSkillError("");
    setSkillMessage("");
    setData((current) => ({
      ...current,
      skills: current.skills.filter(
        (skill) => skill.name.toLowerCase() !== name.toLowerCase()
      ),
    }));
  };

  const importMySkills = async () => {
    setImportingSkills(true);
    setSkillError("");
    setSkillMessage("");
    try {
      const result = await authorizedFetch<{ skills: UserSkillItem[] }>(
        "/api/user-skills"
      );
      const savedSkills = result.skills || [];
      if (savedSkills.length === 0) {
        setSkillMessage(
          "No skills found in My Skills. Add skills there first to import them."
        );
        return;
      }

      const existingKeys = new Set(
        data.skills.map((skill) => skill.name.trim().toLowerCase())
      );
      const toAdd: ResumeData["skills"] = [];
      for (const item of savedSkills) {
        const key = item.display_name.trim().toLowerCase();
        if (!key || existingKeys.has(key)) continue;
        existingKeys.add(key);
        toAdd.push({
          name: item.display_name.trim(),
          proficiency: item.proficiency_level || "",
          years:
            typeof item.years_of_experience === "number"
              ? item.years_of_experience
              : null,
        });
      }

      if (toAdd.length === 0) {
        setSkillMessage("All saved skills from My Skills are already added.");
        return;
      }

      setData((current) => ({
        ...current,
        skills: [...current.skills, ...toAdd],
      }));
      setSkillMessage(
        `Imported ${toAdd.length} skill${toAdd.length === 1 ? "" : "s"} from My Skills.`
      );
    } catch (err) {
      setSkillError(
        err instanceof ApiError
          ? err.message
          : "Failed to import skills from My Skills."
      );
    } finally {
      setImportingSkills(false);
    }
  };

  const toggleSection = (id: string) => {
    setData((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === id ? { ...section, enabled: !section.enabled } : section
      ),
    }));
  };

  const moveSection = (id: string, direction: -1 | 1) => {
    setData((current) => {
      const ordered = [...current.sections].sort((a, b) => a.order - b.order);
      const index = ordered.findIndex((section) => section.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= ordered.length) return current;
      const currentOrder = ordered[index].order;
      ordered[index] = { ...ordered[index], order: ordered[target].order };
      ordered[target] = { ...ordered[target], order: currentOrder };
      return { ...current, sections: ordered };
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin" />
        Loading resume...
      </div>
    );
  }

  if (resumeId && !resume) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error || "This resume is unavailable."}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => window.location.reload()}>
            Retry
          </Button>
          <Button
            variant="outline"
            onClick={() => router.push("/dashboard/resumes")}
          >
            Back to Resume Studio
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">
            {resumeId || resume?.id ? "Edit Resume" : "New Resume"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review every generated detail before exporting.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {saveState === "saving" && (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Saving...
            </span>
          )}
          {saveState === "dirty" && (
            <span role="status" className="text-xs text-amber-600">
              Unsaved changes
            </span>
          )}
          {saveState === "saved" && savedAt && (
            <span
              role="status"
              className="inline-flex items-center gap-1 text-xs text-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved {savedAt}
            </span>
          )}
          {saveState === "error" && (
            <button
              type="button"
              onClick={() => void performSave({ force: !resumeRef.current?.id })}
              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              <RefreshCw className="h-3 w-3" />
              Retry save
            </button>
          )}

          <Button
            variant="outline"
            onClick={() => void performSave({ force: !resumeRef.current?.id })}
            disabled={saveState === "saving"}
            className="gap-2"
          >
            {saveState === "saving" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Save
          </Button>
          <Button
            variant="outline"
            onClick={() => void exportPdf()}
            disabled={exporting}
            className="gap-2"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {exporting ? "Preparing PDF..." : "Export PDF"}
          </Button>
        </div>
      </div>

      {saveState === "error" && saveError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          <span className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            Autosave failed: {saveError}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void performSave({ force: !resumeRef.current?.id })}
            className="gap-1.5 border-red-200 bg-white text-red-700 hover:bg-red-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Mobile / Tablet pane switcher */}
      <div className="flex rounded-xl border border-slate-200 bg-white p-1 xl:hidden">
        <button
          type="button"
          onClick={() => setMobilePane("edit")}
          aria-pressed={mobilePane === "edit"}
          className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
            mobilePane === "edit"
              ? "bg-[#172554] text-white"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          Edit Resume
        </button>
        <button
          type="button"
          onClick={() => setMobilePane("preview")}
          aria-pressed={mobilePane === "preview"}
          className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
            mobilePane === "preview"
              ? "bg-[#172554] text-white"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          Preview &amp; Tools
        </button>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div
          className={`min-w-0 space-y-5 ${
            mobilePane === "preview" ? "hidden xl:block" : ""
          }`}
        >
          {/* Resume Setup */}
          <Card>
            <CardHeader>
              <CardTitle>Resume Setup</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="resume-title">Resume title</Label>
                <Input
                  id="resume-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="target-role">Target role</Label>
                <Input
                  id="target-role"
                  value={targetRole}
                  onChange={(event) => setTargetRole(event.target.value)}
                  placeholder="e.g. Frontend Developer"
                  className="mt-1.5"
                />
              </div>
              <div className="sm:col-span-2">
                <Label className="mb-2 block">Template Gallery (25 Designs)</Label>
                <TemplateGallery
                  selectedTemplateId={selectedTemplateId}
                  onSelectTemplate={(nextId) => setTemplateId(nextId)}
                />
              </div>
              <div className="sm:col-span-2">
                <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#172554]">
                      Include profile picture in resume
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {loadingAvatar
                        ? "Checking profile picture availability..."
                        : hasAvatar
                          ? "When turned on, your profile photo is placed automatically for the selected template."
                          : "No profile picture uploaded yet. "}
                      {!loadingAvatar && !hasAvatar && (
                        <Link
                          href="/profile"
                          className="font-medium text-[#7557E8] underline-offset-2 hover:underline"
                        >
                          Upload one in My Profile
                        </Link>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(data.includePhoto && hasAvatar)}
                    aria-label="Include profile picture in resume"
                    disabled={loadingAvatar || (!hasAvatar && !data.includePhoto)}
                    onClick={() =>
                      setData((current) => ({
                        ...current,
                        includePhoto: !(current.includePhoto && hasAvatar),
                      }))
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7557E8] disabled:cursor-not-allowed disabled:opacity-50 ${
                      data.includePhoto && hasAvatar
                        ? "border-[#7557E8] bg-[#7557E8]"
                        : "border-slate-300 bg-slate-200"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                        data.includePhoto && hasAvatar
                          ? "translate-x-6"
                          : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              </div>
              <div className="sm:col-span-2">
                <Button
                  variant="violet"
                  onClick={() => void generate()}
                  disabled={generating}
                  className="gap-2"
                >
                  {generating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Generate with saved profile
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Personal Details */}
          <Card>
            <CardHeader>
              <CardTitle>Personal Details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  ["fullName", "Full name"],
                  ["email", "Email"],
                  ["phone", "Phone"],
                  ["location", "Location"],
                  ["headline", "Professional headline"],
                  ["website", "Website"],
                  ["linkedin", "LinkedIn"],
                  ["github", "GitHub"],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <Label htmlFor={`personal-${field}`}>{label}</Label>
                  <Input
                    id={`personal-${field}`}
                    value={data.personalDetails[field]}
                    onChange={(event) =>
                      updatePersonal(field, event.target.value)
                    }
                    className="mt-1.5"
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Professional Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Professional Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <textarea
                className={textAreaClass}
                value={data.professionalSummary}
                onChange={(event) =>
                  setData((current) => ({
                    ...current,
                    professionalSummary: event.target.value,
                  }))
                }
                placeholder="Write or generate a concise professional summary."
              />
            </CardContent>
          </Card>

          {/* Structured Skills Management */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Skills</CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void importMySkills()}
                disabled={importingSkills}
                className="shrink-0 gap-1.5"
              >
                {importingSkills ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Import from My Skills
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {skillMessage && (
                <p
                  role="status"
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
                >
                  {skillMessage}
                </p>
              )}
              {skillError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                >
                  {skillError}
                </p>
              )}

              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_150px_96px_auto]">
                <Input
                  value={newSkillName}
                  onChange={(event) => setNewSkillName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addSkill();
                    }
                  }}
                  placeholder="Add a skill (e.g. React)"
                  aria-label="Skill name"
                />
                <select
                  value={newSkillProficiency}
                  onChange={(event) =>
                    setNewSkillProficiency(event.target.value)
                  }
                  aria-label="Skill proficiency (optional)"
                  className={selectClass}
                >
                  <option value="">Proficiency (optional)</option>
                  {["Beginner", "Intermediate", "Advanced", "Expert"].map(
                    (level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    )
                  )}
                </select>
                <Input
                  type="number"
                  min={0}
                  max={60}
                  step={0.5}
                  value={newSkillYears}
                  onChange={(event) => setNewSkillYears(event.target.value)}
                  placeholder="Years"
                  aria-label="Years of experience (optional)"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={addSkill}
                  className="gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>

              {data.skills.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-500">
                  No skills added yet. Add individual skills above or import
                  from My Skills.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {data.skills.map((skill) => (
                    <span
                      key={skill.name}
                      className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-[#F4F1FE] py-1 pl-3 pr-1.5 text-xs font-medium text-[#4C3AA3]"
                    >
                      <span>{skill.name}</span>
                      {(skill.proficiency ||
                        (typeof skill.years === "number" &&
                          skill.years >= 0)) && (
                        <span className="text-[10px] font-normal text-[#7557E8]">
                          {[
                            skill.proficiency,
                            typeof skill.years === "number" && skill.years >= 0
                              ? `${skill.years}y`
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeSkill(skill.name)}
                        aria-label={`Remove ${skill.name}`}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[#7557E8] transition-colors hover:bg-violet-200/70 hover:text-[#4C3AA3]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Education (all schema-supported fields) */}
          <Card>
            <CardHeader>
              <CardTitle>Education</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.education.map((item, index) => (
                <div
                  key={item.id || index}
                  className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2"
                >
                  <div>
                    <Label className="text-[11px] text-slate-500">
                      Institution
                    </Label>
                    <Input
                      value={item.institution}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          education: current.education.map((row, i) =>
                            i === index
                              ? { ...row, institution: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder="University / School"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">Degree</Label>
                    <Input
                      value={item.degree}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          education: current.education.map((row, i) =>
                            i === index
                              ? { ...row, degree: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder="e.g. B.Sc."
                      className="mt-1"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px] text-slate-500">
                      Field of study
                    </Label>
                    <Input
                      value={item.field}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          education: current.education.map((row, i) =>
                            i === index
                              ? { ...row, field: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder="e.g. Computer Science"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">
                      Start date
                    </Label>
                    <Input
                      value={item.startDate || ""}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          education: current.education.map((row, i) =>
                            i === index
                              ? { ...row, startDate: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder="e.g. Sep 2021"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">
                      End date
                    </Label>
                    <Input
                      value={item.endDate || ""}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          education: current.education.map((row, i) =>
                            i === index
                              ? { ...row, endDate: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder="e.g. Jun 2025 or Present"
                      className="mt-1"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px] text-slate-500">
                      Description
                    </Label>
                    <textarea
                      className={`${textAreaClass} mt-1`}
                      value={item.description || ""}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          education: current.education.map((row, i) =>
                            i === index
                              ? { ...row, description: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder="Honors, coursework, GPA, or activities."
                    />
                  </div>
                  <div className="flex justify-end sm:col-span-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setData((current) => ({
                          ...current,
                          education: current.education.filter(
                            (_, i) => i !== index
                          ),
                        }))
                      }
                      className="gap-1 text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setData((current) => ({
                    ...current,
                    education: [
                      ...current.education,
                      {
                        id: crypto.randomUUID(),
                        institution: "",
                        degree: "",
                        field: "",
                        startDate: "",
                        endDate: "",
                        description: "",
                      },
                    ],
                  }))
                }
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Add Education
              </Button>
            </CardContent>
          </Card>

          {/* Work Experience (all schema-supported fields) */}
          <Card>
            <CardHeader>
              <CardTitle>Work Experience</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.experience.map((item, index) => (
                <div
                  key={item.id || index}
                  className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2"
                >
                  <div>
                    <Label className="text-[11px] text-slate-500">
                      Company
                    </Label>
                    <Input
                      value={item.company}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          experience: current.experience.map((row, i) =>
                            i === index
                              ? { ...row, company: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder="Company name"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">
                      Position
                    </Label>
                    <Input
                      value={item.position}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          experience: current.experience.map((row, i) =>
                            i === index
                              ? { ...row, position: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder="Job title"
                      className="mt-1"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px] text-slate-500">
                      Location
                    </Label>
                    <Input
                      value={item.location || ""}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          experience: current.experience.map((row, i) =>
                            i === index
                              ? { ...row, location: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder="e.g. London, UK or Remote"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">
                      Start date
                    </Label>
                    <Input
                      value={item.startDate || ""}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          experience: current.experience.map((row, i) =>
                            i === index
                              ? { ...row, startDate: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder="e.g. Jan 2023"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">
                      End date
                    </Label>
                    <Input
                      value={item.current ? "" : item.endDate || ""}
                      disabled={Boolean(item.current)}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          experience: current.experience.map((row, i) =>
                            i === index
                              ? { ...row, endDate: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder={item.current ? "Present" : "e.g. Dec 2024"}
                      className="mt-1"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-600 sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={Boolean(item.current)}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          experience: current.experience.map((row, i) =>
                            i === index
                              ? {
                                  ...row,
                                  current: event.target.checked,
                                  endDate: event.target.checked
                                    ? ""
                                    : row.endDate,
                                }
                              : row
                          ),
                        }))
                      }
                      className="h-4 w-4 accent-[#7557E8]"
                    />
                    Currently working here
                  </label>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px] text-slate-500">
                      Description / bullet points
                    </Label>
                    <textarea
                      className={`${textAreaClass} mt-1`}
                      value={item.description || ""}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          experience: current.experience.map((row, i) =>
                            i === index
                              ? { ...row, description: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder="Responsibilities and accomplishments"
                    />
                  </div>
                  <div className="flex justify-end sm:col-span-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setData((current) => ({
                          ...current,
                          experience: current.experience.filter(
                            (_, i) => i !== index
                          ),
                        }))
                      }
                      className="gap-1 text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setData((current) => ({
                    ...current,
                    experience: [
                      ...current.experience,
                      {
                        id: crypto.randomUUID(),
                        company: "",
                        position: "",
                        location: "",
                        startDate: "",
                        endDate: "",
                        current: false,
                        description: "",
                      },
                    ],
                  }))
                }
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Add Experience
              </Button>
            </CardContent>
          </Card>

          {/* Projects, Certifications, Achievements & Languages */}
          <Card>
            <CardHeader>
              <CardTitle>
                Projects, Certifications, Achievements &amp; Languages
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Projects */}
              <div className="space-y-2.5">
                <Label className="text-sm font-semibold text-[#172554]">
                  Projects
                </Label>
                {data.projects.map((item, index) => (
                  <div
                    key={item.id || index}
                    className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2"
                  >
                    <div>
                      <Label className="text-[11px] text-slate-500">
                        Project name
                      </Label>
                      <Input
                        value={item.name}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            projects: current.projects.map((row, i) =>
                              i === index
                                ? { ...row, name: event.target.value }
                                : row
                            ),
                          }))
                        }
                        placeholder="Project name"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-slate-500">Role</Label>
                      <Input
                        value={item.role || ""}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            projects: current.projects.map((row, i) =>
                              i === index
                                ? { ...row, role: event.target.value }
                                : row
                            ),
                          }))
                        }
                        placeholder="e.g. Lead Developer"
                        className="mt-1"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="text-[11px] text-slate-500">
                        Project URL
                      </Label>
                      <Input
                        value={item.link || ""}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            projects: current.projects.map((row, i) =>
                              i === index
                                ? { ...row, link: event.target.value }
                                : row
                            ),
                          }))
                        }
                        placeholder="https://..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-slate-500">
                        Start date
                      </Label>
                      <Input
                        value={item.startDate || ""}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            projects: current.projects.map((row, i) =>
                              i === index
                                ? { ...row, startDate: event.target.value }
                                : row
                            ),
                          }))
                        }
                        placeholder="e.g. Mar 2024"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-slate-500">
                        End date
                      </Label>
                      <Input
                        value={item.endDate || ""}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            projects: current.projects.map((row, i) =>
                              i === index
                                ? { ...row, endDate: event.target.value }
                                : row
                            ),
                          }))
                        }
                        placeholder="e.g. Jun 2024"
                        className="mt-1"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="text-[11px] text-slate-500">
                        Description
                      </Label>
                      <textarea
                        className={`${textAreaClass} mt-1`}
                        value={item.description || ""}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            projects: current.projects.map((row, i) =>
                              i === index
                                ? { ...row, description: event.target.value }
                                : row
                            ),
                          }))
                        }
                        placeholder="Project description and outcomes"
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setData((current) => ({
                            ...current,
                            projects: current.projects.filter(
                              (_, i) => i !== index
                            ),
                          }))
                        }
                        className="gap-1 text-red-600 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setData((current) => ({
                      ...current,
                      projects: [
                        ...current.projects,
                        {
                          id: crypto.randomUUID(),
                          name: "",
                          role: "",
                          link: "",
                          startDate: "",
                          endDate: "",
                          description: "",
                        },
                      ],
                    }))
                  }
                  className="gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Add Project
                </Button>
              </div>

              {/* Certifications */}
              <div className="space-y-2.5">
                <Label className="text-sm font-semibold text-[#172554]">
                  Certifications
                </Label>
                {data.certifications.map((item, index) => (
                  <div
                    key={item.id || index}
                    className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2"
                  >
                    <div>
                      <Label className="text-[11px] text-slate-500">
                        Certification name
                      </Label>
                      <Input
                        value={item.name}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            certifications: current.certifications.map(
                              (row, i) =>
                                i === index
                                  ? { ...row, name: event.target.value }
                                  : row
                            ),
                          }))
                        }
                        placeholder="Certification name"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-slate-500">
                        Issuing organization
                      </Label>
                      <Input
                        value={item.issuer || ""}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            certifications: current.certifications.map(
                              (row, i) =>
                                i === index
                                  ? { ...row, issuer: event.target.value }
                                  : row
                            ),
                          }))
                        }
                        placeholder="Issuer"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-slate-500">
                        Issue date
                      </Label>
                      <Input
                        value={item.issueDate || ""}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            certifications: current.certifications.map(
                              (row, i) =>
                                i === index
                                  ? { ...row, issueDate: event.target.value }
                                  : row
                            ),
                          }))
                        }
                        placeholder="e.g. Aug 2024"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-slate-500">
                        Credential ID
                      </Label>
                      <Input
                        value={item.credentialId || ""}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            certifications: current.certifications.map(
                              (row, i) =>
                                i === index
                                  ? { ...row, credentialId: event.target.value }
                                  : row
                            ),
                          }))
                        }
                        placeholder="Optional credential ID"
                        className="mt-1"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="text-[11px] text-slate-500">
                        Credential URL
                      </Label>
                      <Input
                        value={item.link || ""}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            certifications: current.certifications.map(
                              (row, i) =>
                                i === index
                                  ? { ...row, link: event.target.value }
                                  : row
                            ),
                          }))
                        }
                        placeholder="https://..."
                        className="mt-1"
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setData((current) => ({
                            ...current,
                            certifications: current.certifications.filter(
                              (_, i) => i !== index
                            ),
                          }))
                        }
                        className="gap-1 text-red-600 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setData((current) => ({
                      ...current,
                      certifications: [
                        ...current.certifications,
                        {
                          id: crypto.randomUUID(),
                          name: "",
                          issuer: "",
                          issueDate: "",
                          credentialId: "",
                          link: "",
                        },
                      ],
                    }))
                  }
                  className="gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Add Certification
                </Button>
              </div>

              {/* Achievements */}
              <div className="space-y-2.5">
                <Label className="text-sm font-semibold text-[#172554]">
                  Achievements
                </Label>
                {data.achievements.map((item, index) => (
                  <div
                    key={item.id || index}
                    className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2"
                  >
                    <div>
                      <Label className="text-[11px] text-slate-500">
                        Title
                      </Label>
                      <Input
                        value={item.title}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            achievements: current.achievements.map((row, i) =>
                              i === index
                                ? { ...row, title: event.target.value }
                                : row
                            ),
                          }))
                        }
                        placeholder="Achievement title"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-slate-500">Date</Label>
                      <Input
                        value={item.date || ""}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            achievements: current.achievements.map((row, i) =>
                              i === index
                                ? { ...row, date: event.target.value }
                                : row
                            ),
                          }))
                        }
                        placeholder="e.g. May 2024"
                        className="mt-1"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="text-[11px] text-slate-500">
                        Description
                      </Label>
                      <textarea
                        className={`${textAreaClass} mt-1`}
                        value={item.description || ""}
                        onChange={(event) =>
                          setData((current) => ({
                            ...current,
                            achievements: current.achievements.map((row, i) =>
                              i === index
                                ? { ...row, description: event.target.value }
                                : row
                            ),
                          }))
                        }
                        placeholder="Description"
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setData((current) => ({
                            ...current,
                            achievements: current.achievements.filter(
                              (_, i) => i !== index
                            ),
                          }))
                        }
                        className="gap-1 text-red-600 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setData((current) => ({
                      ...current,
                      achievements: [
                        ...current.achievements,
                        {
                          id: crypto.randomUUID(),
                          title: "",
                          date: "",
                          description: "",
                        },
                      ],
                    }))
                  }
                  className="gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Add Achievement
                </Button>
              </div>

              {/* Languages */}
              <div className="space-y-2.5">
                <Label className="text-sm font-semibold text-[#172554]">
                  Languages
                </Label>
                {data.languages.map((item, index) => (
                  <div
                    key={item.id || index}
                    className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-[1fr_180px_auto]"
                  >
                    <Input
                      value={item.name}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          languages: current.languages.map((row, i) =>
                            i === index
                              ? { ...row, name: event.target.value }
                              : row
                          ),
                        }))
                      }
                      placeholder="Language"
                    />
                    <select
                      value={item.proficiency}
                      onChange={(event) =>
                        setData((current) => ({
                          ...current,
                          languages: current.languages.map((row, i) =>
                            i === index
                              ? {
                                  ...row,
                                  proficiency: event.target
                                    .value as typeof row.proficiency,
                                }
                              : row
                          ),
                        }))
                      }
                      className={selectClass}
                    >
                      {[
                        "Native",
                        "Fluent",
                        "Professional",
                        "Conversational",
                        "Basic",
                      ].map((level) => (
                        <option key={level}>{level}</option>
                      ))}
                    </select>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setData((current) => ({
                          ...current,
                          languages: current.languages.filter(
                            (_, i) => i !== index
                          ),
                        }))
                      }
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                      Remove
                    </Button>
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setData((current) => ({
                      ...current,
                      languages: [
                        ...current.languages,
                        {
                          id: crypto.randomUUID(),
                          name: "",
                          proficiency: "Professional",
                        },
                      ],
                    }))
                  }
                  className="gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Add Language
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column */}
        <div
          className={`min-w-0 space-y-5 ${
            mobilePane === "edit" ? "hidden xl:block" : ""
          }`}
        >
          {CANVA_RESUME_STUDIO_ENABLED && (
            <div id="canva-integration-panel">
              <CanvaTemplateStudio
                resumeId={resume?.id ?? resumeId}
                resumeTitle={title}
              />
            </div>
          )}

          {/* Sections */}
          <Card>
            <CardHeader>
              <CardTitle>Sections</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {[...data.sections]
                .sort((a, b) => a.order - b.order)
                .map((section) => (
                  <div
                    key={section.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
                  >
                    <span>{section.title}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveSection(section.id, -1)}
                        aria-label={`Move ${section.title} up`}
                        className="rounded px-1.5 py-1 text-slate-400 hover:bg-slate-100"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(section.id, 1)}
                        aria-label={`Move ${section.title} down`}
                        className="rounded px-1.5 py-1 text-slate-400 hover:bg-slate-100"
                      >
                        ↓
                      </button>
                      <input
                        type="checkbox"
                        checked={section.enabled}
                        onChange={() => toggleSection(section.id)}
                        className="ml-1 h-4 w-4 accent-[#7557E8]"
                      />
                    </div>
                  </div>
                ))}
              {data.customSections.map((section, index) => (
                <div
                  key={section.id}
                  className="space-y-2 rounded-lg border border-slate-200 p-2"
                >
                  <Input
                    value={section.title}
                    onChange={(event) =>
                      setData((current) => ({
                        ...current,
                        customSections: current.customSections.map((row, i) =>
                          i === index
                            ? { ...row, title: event.target.value }
                            : row
                        ),
                      }))
                    }
                    placeholder="Custom section title"
                  />
                  <textarea
                    className={textAreaClass}
                    value={section.content}
                    onChange={(event) =>
                      setData((current) => ({
                        ...current,
                        customSections: current.customSections.map((row, i) =>
                          i === index
                            ? { ...row, content: event.target.value }
                            : row
                        ),
                      }))
                    }
                    placeholder="Section content"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setData((current) => ({
                        ...current,
                        customSections: current.customSections.filter(
                          (_, i) => i !== index
                        ),
                      }))
                    }
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setData((current) => ({
                    ...current,
                    customSections: [
                      ...current.customSections,
                      {
                        id: crypto.randomUUID(),
                        title: "Additional Information",
                        content: "",
                      },
                    ],
                  }))
                }
                className="w-full gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Add Custom Section
              </Button>
            </CardContent>
          </Card>

          {/* Resume Preview */}
          <Card>
            <CardHeader>
              <CardTitle>Resume Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <ResumePreviewFrame title={title || "Full A4 Resume Preview"}>
                <ResumeTemplateRenderer
                  data={data}
                  templateId={templateId}
                  avatarUrl={data.includePhoto && hasAvatar ? avatarUrl : null}
                />
              </ResumePreviewFrame>
            </CardContent>
          </Card>

          {/* Complete ATS Analysis UI */}
          <Card>
            <CardHeader>
              <CardTitle>ATS-style Readability</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Label htmlFor="ats-jd">Optional job description</Label>
              <textarea
                id="ats-jd"
                className={textAreaClass}
                value={jobDescription}
                onChange={(event) => setJobDescription(event.target.value)}
                placeholder="Paste the target job description."
              />
              <Button
                variant="outline"
                onClick={() => void analyze()}
                disabled={analyzing}
                className="w-full gap-2"
              >
                {analyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Analyze Resume
              </Button>

              {analysis && (
                <div className="space-y-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div>
                    <p className="font-semibold text-[#172554]">
                      Overall Assessment
                    </p>
                    <p className="mt-1 leading-relaxed text-slate-700">
                      {analysis.overallAssessment}
                    </p>
                  </div>

                  {Array.isArray(analysis.sectionFindings) &&
                    analysis.sectionFindings.length > 0 && (
                      <div className="space-y-2">
                        <p className="font-semibold text-[#172554]">
                          Section Findings
                        </p>
                        <ul className="space-y-2">
                          {analysis.sectionFindings.map((item, i) => {
                            const style = getFindingBadgeStyle(item.status);
                            return (
                              <li
                                key={`${item.section}-${i}`}
                                className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <span className="font-semibold text-[#172554]">
                                    {item.section}
                                  </span>
                                  <Badge
                                    variant={style.variant}
                                    className={style.className}
                                  >
                                    {style.label}
                                  </Badge>
                                </div>
                                <p className="mt-1 leading-relaxed text-slate-600">
                                  {item.finding}
                                </p>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}

                  {Array.isArray(analysis.strengths) &&
                    analysis.strengths.length > 0 && (
                      <div>
                        <p className="font-semibold text-emerald-800">
                          Strengths
                        </p>
                        <ul className="mt-1 list-disc space-y-1 pl-4">
                          {analysis.strengths.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {Array.isArray(analysis.missingInformation) &&
                    analysis.missingInformation.length > 0 && (
                      <div>
                        <p className="font-semibold text-amber-800">
                          Missing Information
                        </p>
                        <ul className="mt-1 list-disc space-y-1 pl-4">
                          {analysis.missingInformation.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {Array.isArray(analysis.suggestions) &&
                    analysis.suggestions.length > 0 && (
                      <div>
                        <p className="font-semibold text-[#172554]">
                          Suggestions
                        </p>
                        <ul className="mt-1 list-disc space-y-1 pl-4">
                          {analysis.suggestions.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
