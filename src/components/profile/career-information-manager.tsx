"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { authorizedFetch, ApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DbUserProfile } from "@/types";

type SectionKey =
  | "education"
  | "workExperience"
  | "projects"
  | "certifications"
  | "achievements"
  | "languages";

const sectionConfig: Array<{
  key: SectionKey;
  label: string;
  template: Record<string, unknown>;
  summary: string[];
}> = [
  {
    key: "education",
    label: "Education",
    template: {
      institution: "",
      degree: "",
      field: "",
      startDate: "",
      endDate: "",
      description: "",
    },
    summary: ["institution", "degree", "field"],
  },
  {
    key: "workExperience",
    label: "Work Experience",
    template: {
      company: "",
      position: "",
      location: "",
      startDate: "",
      endDate: "",
      current: false,
      description: "",
    },
    summary: ["position", "company"],
  },
  {
    key: "projects",
    label: "Projects",
    template: {
      name: "",
      role: "",
      link: "",
      startDate: "",
      endDate: "",
      description: "",
    },
    summary: ["name", "role"],
  },
  {
    key: "certifications",
    label: "Certifications",
    template: {
      name: "",
      issuer: "",
      issueDate: "",
      credentialId: "",
      link: "",
    },
    summary: ["name", "issuer"],
  },
  {
    key: "achievements",
    label: "Achievements",
    template: { title: "", date: "", description: "" },
    summary: ["title", "date"],
  },
  {
    key: "languages",
    label: "Languages",
    template: { name: "", proficiency: "Professional" },
    summary: ["name", "proficiency"],
  },
];

export function CareerInformationManager() {
  const [profile, setProfile] = useState<DbUserProfile | null>(null);
  const [active, setActive] = useState<SectionKey>("education");
  const [values, setValues] = useState<
    Record<SectionKey, Array<Record<string, unknown>>>
  >({
    education: [],
    workExperience: [],
    projects: [],
    certifications: [],
    achievements: [],
    languages: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await authorizedFetch<{ profile: DbUserProfile }>(
        "/api/profile"
      );
      setProfile(data.profile);
      setValues({
        education: (data.profile.education ||
          []) as unknown as Array<Record<string, unknown>>,
        workExperience: (data.profile.work_experience ||
          []) as unknown as Array<Record<string, unknown>>,
        projects: (data.profile.projects ||
          []) as unknown as Array<Record<string, unknown>>,
        certifications: (data.profile.certifications ||
          []) as unknown as Array<Record<string, unknown>>,
        achievements: (data.profile.achievements ||
          []) as unknown as Array<Record<string, unknown>>,
        languages: (data.profile.languages ||
          []) as unknown as Array<Record<string, unknown>>,
      });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load career information."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!profile) return;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await authorizedFetch<{ profile: DbUserProfile }>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          fullName: profile.full_name,
          country: profile.country,
          city: profile.city,
          phone: profile.phone,
          ageRange: profile.age_range,
          headline: profile.headline,
          education: values.education,
          workExperience: values.workExperience,
          projects: values.projects,
          certifications: values.certifications,
          achievements: values.achievements,
          languages: values.languages,
        }),
      });
      setMessage("Career information saved.");
      window.setTimeout(() => setMessage(""), 3000);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to save career information."
      );
    } finally {
      setSaving(false);
    }
  };

  const config = sectionConfig.find((item) => item.key === active)!;
  const entries = values[active];

  const addEntry = () => {
    setValues((current) => ({
      ...current,
      [active]: [
        ...current[active],
        { id: crypto.randomUUID(), ...config.template },
      ],
    }));
  };

  const removeEntry = (index: number) => {
    setValues((current) => ({
      ...current,
      [active]: current[active].filter((_, i) => i !== index),
    }));
  };

  const updateEntry = (index: number, field: string, value: unknown) => {
    setValues((current) => ({
      ...current,
      [active]: current[active].map((entry, i) =>
        i === index ? { ...entry, [field]: value } : entry
      ),
    }));
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#7557E8]" />
          Loading career information...
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Career Information</CardTitle>
        <CardDescription>
          Maintain the verified facts that Resume Studio can use. Do not add
          information you cannot substantiate.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {message && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {message}
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {sectionConfig.map((item) => {
            const count = values[item.key].length;
            const isActive = active === item.key;
            return (
              <button
                type="button"
                key={item.key}
                onClick={() => setActive(item.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                  isActive
                    ? "border-[#7557E8] bg-[#F4F1FE] text-[#4C3AA3]"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span>{item.label}</span>
                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                      isActive
                        ? "bg-[#7557E8] text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="space-y-4">
          {entries.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-8 text-center">
              <p className="text-sm font-medium text-[#172554]">
                No {config.label.toLowerCase()} entries yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Add your first entry below so it can be reused across Resume
                Studio and applications.
              </p>
            </div>
          )}

          {entries.map((entry, index) => (
            <div
              key={String(entry.id || index)}
              className="rounded-xl border border-slate-200 bg-slate-50/40 p-4"
            >
              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <p className="min-w-0 break-words text-sm font-semibold text-[#172554]">
                  {config.summary
                    .map((field) => String(entry[field] || ""))
                    .filter(Boolean)
                    .join(" — ") || `New ${config.label} entry`}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeEntry(index)}
                  className="h-8 shrink-0 self-start gap-1 text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                  Remove
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {Object.keys(config.template).map((field) =>
                  typeof entry[field] === "boolean" ? (
                    <label
                      key={field}
                      className="flex items-center gap-2 self-end pb-2 text-xs font-medium text-slate-600"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(entry[field])}
                        onChange={(event) =>
                          updateEntry(index, field, event.target.checked)
                        }
                        className="h-4 w-4 accent-[#7557E8]"
                      />
                      Current / Present
                    </label>
                  ) : (
                    <div
                      key={field}
                      className={field === "description" ? "sm:col-span-2" : ""}
                    >
                      <label className="mb-1 block text-[11px] font-medium capitalize text-slate-500">
                        {field.replace(/([A-Z])/g, " $1")}
                      </label>
                      {field === "description" ? (
                        <textarea
                          value={String(entry[field] ?? "")}
                          onChange={(event) =>
                            updateEntry(index, field, event.target.value)
                          }
                          className="min-h-20 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#7557E8]"
                        />
                      ) : (
                        <input
                          type="text"
                          value={String(entry[field] ?? "")}
                          onChange={(event) =>
                            updateEntry(index, field, event.target.value)
                          }
                          className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#7557E8]"
                        />
                      )}
                    </div>
                  )
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addEntry}
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Add {config.label}
          </Button>
          <Button
            type="button"
            variant="violet"
            size="sm"
            onClick={() => void save()}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save Career Information"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
