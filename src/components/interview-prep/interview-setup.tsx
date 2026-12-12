"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Loader2, Play, Sparkles } from "lucide-react";
import Link from "next/link";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { InterviewDifficulty, InterviewSessionRecord, InterviewType, ResumeRecord } from "@/types";

const interviewTypes: Array<{ value: InterviewType; label: string }> = [
  { value: "general", label: "General" },
  { value: "hr", label: "HR" },
  { value: "technical", label: "Technical" },
  { value: "behavioral", label: "Behavioral" },
  { value: "situational", label: "Situational" },
  { value: "role-specific", label: "Role-specific" },
];
const difficulties: Array<{ value: InterviewDifficulty; label: string }> = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];
const fieldClass = "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15";
const textAreaClass = "min-h-28 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-6 text-slate-700 outline-none focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15";

export function InterviewSetup() {
  const router = useRouter();
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [interviewType, setInterviewType] = useState<InterviewType>("general");
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>("intermediate");
  const [questionCount, setQuestionCount] = useState(5);
  const [resumeId, setResumeId] = useState("");
  const [additionalInstructions, setAdditionalInstructions] = useState("");
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [resumeError, setResumeError] = useState("");
  const [sourceError, setSourceError] = useState("");
  const [createdSessionId, setCreatedSessionId] = useState("");
  const [creating, setCreating] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadSetup = async () => {
      try {
        const result = await authorizedFetch<{ resumes: ResumeRecord[] }>("/api/resumes");
        if (active) setResumes(result.resumes);
      } catch {
        if (active) setResumeError("Saved resumes could not be loaded. You can continue without linking one.");
      }
      const sourceId = new URLSearchParams(window.location.search).get("from");
      if (!sourceId) return;
      try {
        const result = await authorizedFetch<{ session: InterviewSessionRecord }>(`/api/interview-sessions/${sourceId}`);
        if (!active) return;
        const source = result.session;
        setJobTitle(source.job_title);
        setCompanyName(source.company_name || "");
        setJobDescription(source.job_description || "");
        setInterviewType(source.interview_type);
        setDifficulty(source.difficulty);
        setQuestionCount(source.question_count);
        setResumeId(source.resume_id || "");
        setAdditionalInstructions(source.additional_instructions || "");
      } catch (err) {
        if (active) setSourceError(err instanceof ApiError ? err.message : "Previous session setup could not be loaded.");
      }
    };
    void loadSetup();
    return () => { active = false; };
  }, []);

  const generateQuestions = async (sessionId: string) => {
    setLoadingQuestions(true);
    setError("");
    try {
      await authorizedFetch(`/api/interview-sessions/${sessionId}/generate-questions`, { method: "POST" });
      router.push(`/dashboard/interview-prep/${sessionId}`);
    } catch (err) {
      setError(err instanceof ApiError
        ? `Your setup is saved, but questions could not be generated: ${err.message}`
        : "Your setup is saved, but questions could not be generated. Retry to continue.");
    } finally {
      setLoadingQuestions(false);
    }
  };

  const start = async () => {
    if (!jobTitle.trim()) {
      setError("Enter a job title to continue.");
      return;
    }
    setCreating(true);
    setError("");
    try {
      const result = await authorizedFetch<{ session: InterviewSessionRecord }>("/api/interview-sessions", {
        method: "POST",
        body: JSON.stringify({
          jobTitle,
          companyName,
          jobDescription,
          interviewType,
          difficulty,
          questionCount,
          resumeId: resumeId || null,
          additionalInstructions,
        }),
      });
      setCreatedSessionId(result.session.id);
      await generateQuestions(result.session.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create interview session.");
    } finally {
      setCreating(false);
    }
  };

  const retrySetup = async () => {
    if (!createdSessionId) return;
    setCreating(true);
    setError("");
    try {
      await authorizedFetch(`/api/interview-sessions/${createdSessionId}`, {
        method: "PATCH",
        body: JSON.stringify({
          jobTitle,
          companyName,
          jobDescription,
          additionalInstructions,
          interviewType,
          difficulty,
          questionCount,
          resumeId: resumeId || null,
        }),
      });
      await generateQuestions(createdSessionId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update the saved setup.");
    } finally {
      setCreating(false);
    }
  };

  const busy = creating || loadingQuestions;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <Link href="/dashboard/interview-prep" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#172554]"><ArrowLeft className="h-3.5 w-3.5" />Interview Preparation</Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#172554]">Set up an interview</h1>
        <p className="mt-1 text-sm text-slate-500">Choose what you are preparing for. Your saved career profile and linked resume will be used where relevant.</p>
      </header>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
      {resumeError && <p role="status" className="text-xs text-amber-700">{resumeError}</p>}
      {sourceError && <p role="status" className="text-xs text-amber-700">{sourceError}</p>}

      <Card>
        <CardHeader><CardTitle>Role and interview format</CardTitle><CardDescription>Job title is required; the other details help tailor practice.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-600">Job title <span aria-hidden="true" className="text-red-600">*</span></span><input required value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} maxLength={160} className={fieldClass} placeholder="e.g. Junior Data Analyst" /></label>
          <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-600">Company name</span><input value={companyName} onChange={(event) => setCompanyName(event.target.value)} maxLength={160} className={fieldClass} /></label>
          <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-600">Job description</span><textarea value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} maxLength={10000} rows={6} className={textAreaClass} placeholder="Paste relevant responsibilities and requirements, if available." /><span className="block text-right text-[11px] text-slate-400">{jobDescription.length}/10000</span></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5"><span className="block text-xs font-medium text-slate-600">Interview type</span><select value={interviewType} onChange={(event) => setInterviewType(event.target.value as InterviewType)} className={fieldClass}>{interviewTypes.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
            <label className="space-y-1.5"><span className="block text-xs font-medium text-slate-600">Difficulty</span><select value={difficulty} onChange={(event) => setDifficulty(event.target.value as InterviewDifficulty)} className={fieldClass}>{difficulties.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
            <label className="space-y-1.5"><span className="block text-xs font-medium text-slate-600">Number of questions</span><select value={questionCount} onChange={(event) => setQuestionCount(Number(event.target.value))} className={fieldClass}><option value={5}>5 questions</option><option value={10}>10 questions</option><option value={15}>15 questions</option></select></label>
            <label className="space-y-1.5"><span className="block text-xs font-medium text-slate-600">Link a saved resume (optional)</span><select value={resumeId} onChange={(event) => setResumeId(event.target.value)} className={fieldClass}><option value="">No resume selected</option>{resumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.title}</option>)}</select></label>
          </div>
          <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-600">Additional instructions (optional)</span><textarea value={additionalInstructions} onChange={(event) => setAdditionalInstructions(event.target.value)} maxLength={1500} rows={3} className={textAreaClass} placeholder="For example: focus on explaining technical concepts to a non-technical audience." /></label>
          <div className="rounded-lg border border-sky-100 bg-sky-50 px-3.5 py-3 text-xs leading-5 text-sky-900"><Sparkles className="mr-1 inline h-3.5 w-3.5" />Questions use saved profile, skills, experience, education, projects, and your linked resume where relevant. You do not need to re-enter profile information.</div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button variant="violet" onClick={() => void (createdSessionId ? retrySetup() : start())} disabled={busy} className="gap-2">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              {loadingQuestions ? "Generating questions..." : createdSessionId ? "Retry question generation" : "Create session and generate questions"}
            </Button>
            <p className="text-[11px] text-slate-500">You can resume an unfinished session later.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
