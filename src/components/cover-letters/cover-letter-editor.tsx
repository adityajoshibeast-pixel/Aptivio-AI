"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { getFirebaseAuth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CoverLetterContent, CoverLetterRecord, CoverLetterStatus, ResumeRecord } from "@/types";

const tones = ["Professional", "Formal", "Confident", "Concise", "Enthusiastic"] as const;
const initialContent: CoverLetterContent = { greeting: "Dear Hiring Manager,", paragraphs: [""], closing: "Sincerely," };
const inputClass = "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15";
const textAreaClass = "min-h-24 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-6 text-slate-700 outline-none transition focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15";
const statusNames: Record<CoverLetterStatus, string> = { draft: "Draft", ready: "Ready", submitted: "Submitted", archived: "Archived" };
type ImprovementAction = "improve-writing" | "concise" | "professional" | "job-alignment" | "grammar" | "rewrite-selection";
interface TextSelection { index: number; text: string }

interface Props { coverLetterId?: string }

export function CoverLetterEditor({ coverLetterId }: Props) {
  const router = useRouter();
  const [letter, setLetter] = useState<CoverLetterRecord | null>(null);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [title, setTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [resumeId, setResumeId] = useState("");
  const [tone, setTone] = useState<(typeof tones)[number]>("Professional");
  const [status, setStatus] = useState<CoverLetterStatus>("draft");
  const [content, setContent] = useState<CoverLetterContent>(initialContent);
  const [extraSkills, setExtraSkills] = useState("");
  const [extraExperience, setExtraExperience] = useState("");
  const [extraEducation, setExtraEducation] = useState("");
  const [extraProjects, setExtraProjects] = useState("");
  const [extraAchievements, setExtraAchievements] = useState("");
  const [instructions, setInstructions] = useState("");
  const [selection, setSelection] = useState<TextSelection | null>(null);
  const [suggestion, setSuggestion] = useState<{ text: string; index: number; selection?: string } | null>(null);
  const [loading, setLoading] = useState(Boolean(coverLetterId));
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [improving, setImproving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const hasUnsavedChanges = !letter ||
    letter.title !== title ||
    (letter.company_name || "") !== companyName ||
    (letter.job_title || "") !== jobTitle ||
    (letter.job_description || "") !== jobDescription ||
    (letter.resume_id || "") !== resumeId ||
    letter.tone !== tone ||
    letter.status !== status ||
    JSON.stringify(letter.content) !== JSON.stringify(content);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [letterResult, resumeResult] = await Promise.all([
        coverLetterId
          ? authorizedFetch<{ coverLetter: CoverLetterRecord }>(`/api/cover-letters/${coverLetterId}`)
          : Promise.resolve(null),
        authorizedFetch<{ resumes: ResumeRecord[] }>("/api/resumes"),
      ]);
      setResumes(resumeResult.resumes);
      if (letterResult) {
        const saved = letterResult.coverLetter;
        setLetter(saved);
        setTitle(saved.title);
        setCompanyName(saved.company_name || "");
        setJobTitle(saved.job_title || "");
        setJobDescription(saved.job_description || "");
        setResumeId(saved.resume_id || "");
        setTone(saved.tone);
        setStatus(saved.status);
        setContent(saved.content);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load the editor.");
    } finally {
      setLoading(false);
    }
  }, [coverLetterId]);

  useEffect(() => { void load(); }, [load]);

  const updateParagraph = (index: number, value: string) => {
    setContent((current) => ({ ...current, paragraphs: current.paragraphs.map((paragraph, i) => i === index ? value : paragraph) }));
    setSelection(null);
    setNotice("");
  };

  const generate = async () => {
    if (!jobTitle.trim()) {
      setError("Enter a target job title before generating a letter.");
      return;
    }
    setGenerating(true);
    setError("");
    setNotice("");
    try {
      const result = await authorizedFetch<{ title: string; content: CoverLetterContent }>("/api/cover-letters/generate", {
        method: "POST",
        body: JSON.stringify({
          title: title || undefined,
          jobTitle,
          companyName,
          jobDescription,
          resumeId: resumeId || null,
          tone,
          skills: extraSkills,
          experience: extraExperience,
          education: extraEducation,
          projects: extraProjects,
          achievements: extraAchievements,
          additionalInstructions: instructions,
        }),
      });
      setTitle(result.title);
      setContent(result.content);
      setSuggestion(null);
      setNotice("Draft generated. Review each statement before saving.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to generate a cover letter.");
    } finally {
      setGenerating(false);
    }
  };

  const save = async () => {
    if (!title.trim()) {
      setError("Give this cover letter a title before saving.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    const payload = {
      title, companyName, jobTitle, jobDescription,
      resumeId: resumeId || null, tone, status, content,
    };
    try {
      const result = letter
        ? await authorizedFetch<{ coverLetter: CoverLetterRecord }>(`/api/cover-letters/${letter.id}`, { method: "PATCH", body: JSON.stringify(payload) })
        : await authorizedFetch<{ coverLetter: CoverLetterRecord }>("/api/cover-letters", { method: "POST", body: JSON.stringify(payload) });
      setLetter(result.coverLetter);
      setNotice("All changes saved.");
      if (!coverLetterId) router.replace(`/dashboard/cover-letters/${result.coverLetter.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save cover letter.");
    } finally {
      setSaving(false);
    }
  };

  const improve = async (action: ImprovementAction, index: number) => {
    if (!letter) {
      setError("Save the cover letter before using AI improvement tools.");
      return;
    }
    const selected = selection?.index === index ? selection.text : "";
    setImproving(true);
    setError("");
    setSuggestion(null);
    try {
      const result = await authorizedFetch<{ suggestion: string }>(`/api/cover-letters/${letter.id}/improve`, {
        method: "POST",
        body: JSON.stringify({
          action,
          section: "paragraph",
          paragraphIndex: index,
          selectedText: selected || undefined,
        }),
      });
      setSuggestion({ text: result.suggestion, index, selection: selected || undefined });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to improve this paragraph.");
    } finally {
      setImproving(false);
    }
  };

  const applySuggestion = () => {
    if (!suggestion) return;
    const { index, text, selection: selected } = suggestion;
    setContent((current) => ({
      ...current,
      paragraphs: current.paragraphs.map((paragraph, i) => {
        if (i !== index) return paragraph;
        if (!selected) return text;
        const selectionStart = paragraph.indexOf(selected);
        return selectionStart < 0
          ? paragraph
          : `${paragraph.slice(0, selectionStart)}${text}${paragraph.slice(selectionStart + selected.length)}`;
      }),
    }));
    setSuggestion(null);
    setNotice("Suggestion applied. Save to keep your changes.");
  };

  const copyLetter = async () => {
    const plainText = [content.greeting, ...content.paragraphs, content.closing].filter(Boolean).join("\n\n");
    try {
      await navigator.clipboard.writeText(plainText);
      setNotice("Letter copied to clipboard.");
    } catch {
      setError("Clipboard access was unavailable. Select and copy the preview text instead.");
    }
  };

  const exportPdf = async () => {
    if (!letter) {
      setError("Save the cover letter before exporting.");
      return;
    }
    if (hasUnsavedChanges) {
      setError("Save your changes before exporting the current version.");
      return;
    }
    setExporting(true);
    setError("");
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("You must be signed in to export this letter.");
      const response = await fetch(`/api/cover-letters/${letter.id}/export`, {
        headers: { Authorization: `Bearer ${await user.getIdToken()}` },
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(typeof payload.error === "string" ? payload.error : "Failed to export PDF.");
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${title.replace(/[^a-z0-9-_ ]/gi, "").trim().replace(/\s+/g, "-").toLowerCase() || "cover-letter"}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export PDF.");
    } finally {
      setExporting(false);
    }
  };

  const saveStatus = saving ? "Saving..." : hasUnsavedChanges ? "Unsaved changes" : notice || (letter ? `Last saved ${new Date(letter.updated_at).toLocaleString()}` : "Unsaved draft");

  if (loading) return <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" />Loading cover letter...</div>;
  if (coverLetterId && !letter && error) return <div className="space-y-4"><div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div><Link href="/dashboard/cover-letters"><Button variant="outline">Back to Cover Letters</Button></Link></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <Link href="/dashboard/cover-letters" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#172554]"><ArrowLeft className="h-3.5 w-3.5" />Cover Letter Studio</Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#172554]">{letter ? "Edit cover letter" : "Create cover letter"}</h1>
          <p className="mt-1 text-sm text-slate-500">Keep control of the final wording; review all generated suggestions for accuracy.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void copyLetter()} className="gap-2"><Copy className="h-4 w-4" />Copy</Button>
          <Button variant="outline" onClick={() => void exportPdf()} disabled={exporting || !letter || hasUnsavedChanges} className="gap-2">{exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}Export PDF</Button>
          <Button variant="violet" onClick={() => void save()} disabled={saving} className="gap-2">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save</Button>
        </div>
      </div>

      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div>}
      <div aria-live="polite" className="flex items-center gap-2 text-xs text-slate-500">{notice && !error ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : null}{saveStatus}</div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)]">
        <div className="space-y-5">
          <Card>
            <CardHeader><CardTitle>Job details</CardTitle><CardDescription>Use the role description to guide relevant, truthful personalization.</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-600">Cover letter title</span><input aria-label="Cover letter title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} placeholder="e.g. Product Analyst - Example Co." className={inputClass} /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5"><span className="text-xs font-medium text-slate-600">Target job title</span><input value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} maxLength={160} className={inputClass} /></label>
                <label className="space-y-1.5"><span className="text-xs font-medium text-slate-600">Company name</span><input value={companyName} onChange={(event) => setCompanyName(event.target.value)} maxLength={160} className={inputClass} /></label>
              </div>
              <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-600">Job description</span><textarea value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} maxLength={12000} rows={5} placeholder="Paste the role description. Eligibility requirements will be treated as written." className={textAreaClass} /><span className="block text-right text-[11px] text-slate-400">{jobDescription.length}/12000</span></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5"><span className="text-xs font-medium text-slate-600">Saved resume (optional)</span><select value={resumeId} onChange={(event) => setResumeId(event.target.value)} className={inputClass}><option value="">No resume selected</option>{resumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.title}</option>)}</select></label>
                <label className="space-y-1.5"><span className="text-xs font-medium text-slate-600">Tone</span><select value={tone} onChange={(event) => setTone(event.target.value as (typeof tones)[number])} className={inputClass}>{tones.map((item) => <option key={item}>{item}</option>)}</select></label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5"><span className="text-xs font-medium text-slate-600">Status</span><select value={status} onChange={(event) => setStatus(event.target.value as CoverLetterStatus)} className={inputClass}>{Object.entries(statusNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Personalization details</CardTitle><CardDescription>Saved profile and resume details are used when available. Add only facts that accurately describe you.</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Relevant skills</span><textarea value={extraSkills} onChange={(event) => setExtraSkills(event.target.value)} rows={2} placeholder="Your relevant skills and tools" className={textAreaClass} /></label>
              <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Relevant experience</span><textarea value={extraExperience} onChange={(event) => setExtraExperience(event.target.value)} rows={3} placeholder="Roles, responsibilities, or experience you can substantiate" className={textAreaClass} /></label>
              <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Education</span><textarea value={extraEducation} onChange={(event) => setExtraEducation(event.target.value)} rows={2} placeholder="Relevant education or current studies" className={textAreaClass} /></label>
              <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Projects</span><textarea value={extraProjects} onChange={(event) => setExtraProjects(event.target.value)} rows={2} placeholder="Relevant projects" className={textAreaClass} /></label>
              <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Achievements</span><textarea value={extraAchievements} onChange={(event) => setExtraAchievements(event.target.value)} rows={2} placeholder="Specific achievements you can verify" className={textAreaClass} /></label>
              <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Additional instructions</span><textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} rows={2} placeholder="Optional style preferences (not factual claims)" className={textAreaClass} /></label>
              <Button variant="violet" onClick={() => void generate()} disabled={generating} className="w-full gap-2">{generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{generating ? "Generating..." : "Generate draft with AI"}</Button>
              <p className="text-[11px] leading-5 text-slate-500">AI suggestions can be inaccurate. Review every claim, especially experience, qualifications, and job eligibility, before use.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Write and refine</CardTitle><CardDescription>Changes remain in your editor until you choose to apply suggestions and save.</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-600">Greeting</span><input value={content.greeting} onChange={(event) => setContent((current) => ({ ...current, greeting: event.target.value }))} maxLength={500} className={inputClass} /></label>
              {content.paragraphs.map((paragraph, index) => (
                <div key={index} className="space-y-2 rounded-xl border border-slate-100 p-3">
                  <div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-600">Paragraph {index + 1}</span><Button variant="ghost" size="sm" onClick={() => { setContent((current) => ({ ...current, paragraphs: current.paragraphs.filter((_, i) => i !== index) })); setSelection(null); }} aria-label={`Remove paragraph ${index + 1}`}><Trash2 className="h-3.5 w-3.5 text-slate-500" /></Button></div>
                  <textarea aria-label={`Paragraph ${index + 1}`} value={paragraph} onChange={(event) => updateParagraph(index, event.target.value)} onSelect={(event) => {
                    const target = event.currentTarget;
                    const selected = target.value.slice(target.selectionStart, target.selectionEnd);
                    setSelection(selected.trim() ? { index, text: selected } : null);
                  }} maxLength={6000} rows={5} className={textAreaClass} placeholder="Write a paragraph based on your real experience and the role." />
                  {letter && <div className="flex flex-wrap gap-1.5">
                    {([
                      ["improve-writing", "Improve writing"],
                      ["concise", "More concise"],
                      ["professional", "More professional"],
                      ["job-alignment", "Align to job"],
                      ["grammar", "Fix grammar"],
                      ["rewrite-selection", selection?.index === index ? "Rewrite selection" : "Rewrite paragraph"],
                    ] as [ImprovementAction, string][]).map(([action, label]) => (
                      <Button key={action} size="sm" variant="outline" disabled={improving || !paragraph.trim()} onClick={() => void improve(action, index)} className="h-8 px-2 text-[11px]">
                        {improving && action === "rewrite-selection" ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}{label}
                      </Button>
                    ))}
                  </div>}
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={() => setContent((current) => ({ ...current, paragraphs: [...current.paragraphs, ""] }))} className="gap-1.5"><Plus className="h-3.5 w-3.5" />Add paragraph</Button>
              {suggestion && <div className="rounded-xl border border-violet-200 bg-violet-50 p-4"><p className="text-xs font-semibold text-violet-900">AI suggestion — review before applying</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{suggestion.text}</p><div className="mt-3 flex gap-2"><Button size="sm" variant="violet" onClick={applySuggestion}>Apply suggestion</Button><Button size="sm" variant="outline" onClick={() => setSuggestion(null)}>Dismiss</Button></div></div>}
              <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-600">Closing</span><input value={content.closing} onChange={(event) => setContent((current) => ({ ...current, closing: event.target.value }))} maxLength={1000} className={inputClass} /></label>
            </CardContent>
          </Card>
        </div>

        <Card className="overflow-hidden xl:sticky xl:top-4">
          <CardHeader className="border-b border-slate-100"><CardTitle>Live preview</CardTitle><CardDescription>Professional letter layout · A4 PDF export</CardDescription></CardHeader>
          <CardContent className="max-h-[78vh] overflow-auto bg-slate-100 p-4 sm:p-6">
            <article className="mx-auto min-h-[620px] max-w-[595px] bg-white px-5 py-8 text-[13px] leading-7 text-slate-800 shadow-sm sm:px-12 sm:py-14" aria-label="Cover letter preview">
              <h2 className="mb-2 break-words font-sans text-base font-semibold leading-6 text-[#172554]">{title || "Cover Letter"}</h2>
              {(jobTitle || companyName) && <p className="mb-8 font-sans text-[11px] leading-5 text-slate-500">{[jobTitle, companyName].filter(Boolean).join(" | ")}</p>}
              <p className="mb-5 whitespace-pre-wrap">{content.greeting || "Dear Hiring Manager,"}</p>
              <div className="space-y-4">{content.paragraphs.map((paragraph, index) => <p key={index} className="whitespace-pre-wrap">{paragraph || <span className="text-slate-300">Your paragraph will appear here.</span>}</p>)}</div>
              <p className="mt-6 whitespace-pre-wrap">{content.closing}</p>
            </article>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
