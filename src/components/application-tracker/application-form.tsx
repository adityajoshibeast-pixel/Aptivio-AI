"use client";

import { useEffect, useState } from "react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  ApplicationRecord,
  ApplicationEmploymentType,
  ApplicationStatus,
  ApplicationWorkArrangement,
  CoverLetterRecord,
  ResumeRecord,
} from "@/types";

type FormValues = {
  companyName: string;
  roleTitle: string;
  companyWebsite: string;
  opportunityUrl: string;
  jobDescription: string;
  location: string;
  workArrangement: ApplicationWorkArrangement | "";
  employmentType: ApplicationEmploymentType | "";
  salaryRange: string;
  applicationStatus: ApplicationStatus;
  applicationDeadline: string;
  appliedAt: string;
  nextFollowUpAt: string;
  linkedResumeId: string;
  linkedCoverLetterId: string;
  personalNotes: string;
};

const emptyValues: FormValues = {
  companyName: "",
  roleTitle: "",
  companyWebsite: "",
  opportunityUrl: "",
  jobDescription: "",
  location: "",
  workArrangement: "Not specified",
  employmentType: "",
  salaryRange: "",
  applicationStatus: "saved",
  applicationDeadline: "",
  appliedAt: "",
  nextFollowUpAt: "",
  linkedResumeId: "",
  linkedCoverLetterId: "",
  personalNotes: "",
};

const statusOptions: Array<{ value: ApplicationStatus; label: string }> = [
  { value: "saved", label: "Saved" },
  { value: "preparing", label: "Preparing" },
  { value: "applied", label: "Applied" },
  { value: "assessment", label: "Assessment" },
  { value: "interview", label: "Interview" },
  { value: "offer", label: "Offer" },
  { value: "rejected", label: "Rejected" },
  { value: "withdrawn", label: "Withdrawn" },
];

interface ApplicationFormProps {
  application?: ApplicationRecord;
  onSaved: (application: ApplicationRecord) => void;
  onCancel: () => void;
}

function applicationToForm(application?: ApplicationRecord): FormValues {
  if (!application) return emptyValues;
  return {
    companyName: application.company_name,
    roleTitle: application.role_title,
    companyWebsite: application.company_website || "",
    opportunityUrl: application.opportunity_url || "",
    jobDescription: application.job_description || "",
    location: application.location || "",
    workArrangement: application.work_arrangement || "Not specified",
    employmentType: application.employment_type || "",
    salaryRange: application.salary_range || "",
    applicationStatus: application.application_status,
    applicationDeadline: application.application_deadline || "",
    appliedAt: application.applied_at || "",
    nextFollowUpAt: application.next_follow_up_at || "",
    linkedResumeId: application.linked_resume_id || "",
    linkedCoverLetterId: application.linked_cover_letter_id || "",
    personalNotes: application.personal_notes || "",
  };
}

const inputClass = "mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15";
const textAreaClass = "mt-1 min-h-24 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15";

export function ApplicationForm({ application, onSaved, onCancel }: ApplicationFormProps) {
  const [values, setValues] = useState(() => applicationToForm(application));
  const [resumes, setResumes] = useState<Array<Pick<ResumeRecord, "id" | "title">>>([]);
  const [coverLetters, setCoverLetters] = useState<Array<Pick<CoverLetterRecord, "id" | "title">>>([]);
  const [documentError, setDocumentError] = useState("");
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadDocuments = async () => {
      const results = await Promise.allSettled([
        authorizedFetch<{ resumes: Array<Pick<ResumeRecord, "id" | "title">> }>("/api/resumes?limit=100"),
        authorizedFetch<{ coverLetters: Array<Pick<CoverLetterRecord, "id" | "title">> }>("/api/cover-letters?limit=100"),
      ]);
      if (!active) return;
      if (results[0].status === "fulfilled") setResumes(results[0].value.resumes);
      if (results[1].status === "fulfilled") setCoverLetters(results[1].value.coverLetters);
      if (results.some((result) => result.status === "rejected")) {
        setDocumentError("Some saved documents could not be loaded. You can still save this application and link documents later.");
      }
      setLoadingDocuments(false);
    };
    void loadDocuments();
    return () => { active = false; };
  }, []);

  const setField = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      ...values,
      companyWebsite: values.companyWebsite.trim() || null,
      opportunityUrl: values.opportunityUrl.trim() || null,
      jobDescription: values.jobDescription.trim() || null,
      location: values.location.trim() || null,
      workArrangement: values.workArrangement || null,
      employmentType: values.employmentType || null,
      salaryRange: values.salaryRange.trim() || null,
      applicationDeadline: values.applicationDeadline || null,
      appliedAt: values.appliedAt || null,
      nextFollowUpAt: values.nextFollowUpAt || null,
      linkedResumeId: values.linkedResumeId || null,
      linkedCoverLetterId: values.linkedCoverLetterId || null,
      personalNotes: values.personalNotes.trim() || null,
    };
    try {
      const result = await authorizedFetch<{ application: ApplicationRecord }>(
        application ? `/api/applications/${application.id}` : "/api/applications",
        {
          method: application ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        }
      );
      onSaved(result.application);
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not save this application.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-5">
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {documentError && <p role="status" className="text-sm text-amber-700">{documentError}</p>}

      <Card>
        <CardHeader><CardTitle>Opportunity details</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">Company name *
            <input required maxLength={160} value={values.companyName} onChange={(event) => setField("companyName", event.target.value)} className={inputClass} />
          </label>
          <label className="text-sm font-medium text-slate-700">Role / position title *
            <input required maxLength={160} value={values.roleTitle} onChange={(event) => setField("roleTitle", event.target.value)} className={inputClass} />
          </label>
          <label className="text-sm font-medium text-slate-700">Company website
            <input type="url" maxLength={2048} value={values.companyWebsite} onChange={(event) => setField("companyWebsite", event.target.value)} className={inputClass} placeholder="https://" />
          </label>
          <label className="text-sm font-medium text-slate-700">Opportunity URL
            <input type="url" maxLength={2048} value={values.opportunityUrl} onChange={(event) => setField("opportunityUrl", event.target.value)} className={inputClass} placeholder="https://" />
          </label>
          <label className="text-sm font-medium text-slate-700">Location
            <input maxLength={200} value={values.location} onChange={(event) => setField("location", event.target.value)} className={inputClass} placeholder="City, region, or country" />
          </label>
          <label className="text-sm font-medium text-slate-700">Work arrangement
            <select value={values.workArrangement} onChange={(event) => setField("workArrangement", event.target.value as FormValues["workArrangement"])} className={inputClass}>
              <option value="Not specified">Not specified</option>
              <option>Remote</option><option>Hybrid</option><option>On-site</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Employment type
            <select value={values.employmentType} onChange={(event) => setField("employmentType", event.target.value as FormValues["employmentType"])} className={inputClass}>
              <option value="">Not specified</option>
              <option>Full-time</option><option>Part-time</option><option>Internship</option><option>Apprenticeship</option><option>Other</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Salary range
            <input maxLength={160} value={values.salaryRange} onChange={(event) => setField("salaryRange", event.target.value)} className={inputClass} placeholder="Optional, as listed" />
          </label>
          <label className="text-sm font-medium text-slate-700">Application status *
            <select required value={values.applicationStatus} onChange={(event) => setField("applicationStatus", event.target.value as ApplicationStatus)} className={inputClass}>
              {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Application deadline
            <input type="date" value={values.applicationDeadline} onChange={(event) => setField("applicationDeadline", event.target.value)} className={inputClass} />
          </label>
          <label className="text-sm font-medium text-slate-700">Date applied
            <input type="date" value={values.appliedAt} onChange={(event) => setField("appliedAt", event.target.value)} className={inputClass} />
          </label>
          <label className="text-sm font-medium text-slate-700">Next follow-up
            <input type="date" value={values.nextFollowUpAt} onChange={(event) => setField("nextFollowUpAt", event.target.value)} className={inputClass} />
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Job description
            <textarea maxLength={12000} value={values.jobDescription} onChange={(event) => setField("jobDescription", event.target.value)} className={textAreaClass} rows={5} />
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Personal organization</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">Linked resume
            <select disabled={loadingDocuments} value={values.linkedResumeId} onChange={(event) => setField("linkedResumeId", event.target.value)} className={inputClass}>
              <option value="">No linked resume</option>
              {resumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.title}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Linked cover letter
            <select disabled={loadingDocuments} value={values.linkedCoverLetterId} onChange={(event) => setField("linkedCoverLetterId", event.target.value)} className={inputClass}>
              <option value="">No linked cover letter</option>
              {coverLetters.map((letter) => <option key={letter.id} value={letter.id}>{letter.title}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Personal notes
            <textarea maxLength={8000} value={values.personalNotes} onChange={(event) => setField("personalNotes", event.target.value)} className={textAreaClass} rows={5} />
          </label>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="violet" disabled={saving}>{saving ? "Saving..." : application ? "Save changes" : "Create application"}</Button>
      </div>
    </form>
  );
}
