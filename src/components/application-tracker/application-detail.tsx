"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, CalendarDays, Clock3, ExternalLink, Loader2, Pencil, Trash2 } from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { formatApplicationDate, formatApplicationTimestamp, localDateInputValue } from "@/lib/application-tracker/dates";
import { ApplicationForm } from "@/components/application-tracker/application-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ApplicationEventRecord, ApplicationRecord, ApplicationStatus, CoverLetterRecord, ResumeRecord } from "@/types";

const statusLabels: Record<ApplicationStatus, string> = {
  saved: "Saved",
  preparing: "Preparing",
  applied: "Applied",
  assessment: "Assessment",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

const eventLabels: Record<ApplicationEventRecord["event_type"], string> = {
  application_created: "Application created",
  status_changed: "Status changed",
  interview_scheduled: "Interview scheduled",
  assessment_received: "Assessment received",
  follow_up_completed: "Follow-up completed",
  note_added: "Timeline note",
  offer_received: "Offer received",
  application_withdrawn: "Application withdrawn",
};

const inputClass = "h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15";

export function ApplicationDetail({ applicationId }: { applicationId: string }) {
  const router = useRouter();
  const [application, setApplication] = useState<ApplicationRecord | null>(null);
  const [events, setEvents] = useState<ApplicationEventRecord[]>([]);
  const [linkedResume, setLinkedResume] = useState<Pick<ResumeRecord, "id" | "title"> | null>(null);
  const [linkedCoverLetter, setLinkedCoverLetter] = useState<Pick<CoverLetterRecord, "id" | "title"> | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [eventType, setEventType] = useState("note_added");
  const [eventDescription, setEventDescription] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { application: record } = await authorizedFetch<{ application: ApplicationRecord }>(`/api/applications/${applicationId}`);
      const eventResult = await authorizedFetch<{ events: ApplicationEventRecord[] }>(`/api/applications/${applicationId}/events`);
      const [resumeResult, coverLetterResult] = await Promise.allSettled([
        record.linked_resume_id
          ? authorizedFetch<{ resume: Pick<ResumeRecord, "id" | "title"> }>(`/api/resumes/${record.linked_resume_id}`)
          : Promise.resolve(null),
        record.linked_cover_letter_id
          ? authorizedFetch<{ coverLetter: Pick<CoverLetterRecord, "id" | "title"> }>(`/api/cover-letters/${record.linked_cover_letter_id}`)
          : Promise.resolve(null),
      ]);
      setApplication(record);
      setEvents(eventResult.events);
      setLinkedResume(resumeResult.status === "fulfilled" ? resumeResult.value?.resume || null : null);
      setLinkedCoverLetter(coverLetterResult.status === "fulfilled" ? coverLetterResult.value?.coverLetter || null : null);
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not load this application.");
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => { void load(); }, [load]);

  const changeStatus = async (value: ApplicationStatus) => {
    if (!application || value === application.application_status) return;
    setBusy(true);
    setError("");
    try {
      const result = await authorizedFetch<{ application: ApplicationRecord }>(`/api/applications/${application.id}`, {
        method: "PATCH",
        body: JSON.stringify({ applicationStatus: value }),
      });
      setApplication(result.application);
      const eventResult = await authorizedFetch<{ events: ApplicationEventRecord[] }>(`/api/applications/${application.id}/events`);
      setEvents(eventResult.events);
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not update application status.");
    } finally {
      setBusy(false);
    }
  };

  const addEvent = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!application || !eventDescription.trim()) return;
    setBusy(true);
    setError("");
    try {
      await authorizedFetch(`/api/applications/${application.id}/events`, {
        method: "POST",
        body: JSON.stringify({ eventType, description: eventDescription.trim() }),
      });
      setEventDescription("");
      await load();
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not add application activity.");
    } finally {
      setBusy(false);
    }
  };

  const completeFollowUp = async () => {
    if (!application?.next_follow_up_at) return;
    setBusy(true);
    setError("");
    try {
      await authorizedFetch(`/api/applications/${application.id}/events`, {
        method: "POST",
        body: JSON.stringify({
          eventType: "follow_up_completed",
          description: "Scheduled follow-up marked complete.",
        }),
      });
      await load();
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not complete the follow-up.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!application || !window.confirm(`Delete the application for ${application.company_name}? This also removes its activity history.`)) return;
    setBusy(true);
    setError("");
    try {
      await authorizedFetch(`/api/applications/${application.id}`, { method: "DELETE" });
      router.replace("/dashboard/applications");
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not delete this application.");
      setBusy(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" />Loading application...</div>;
  if (!application) return <div className="space-y-4"><Link href="/dashboard/applications" className="inline-flex items-center gap-2 text-sm text-[#7557E8]"><ArrowLeft className="h-4 w-4" />Applications</Link><p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error || "Application not found."}</p></div>;

  const today = localDateInputValue();
  const followUpOverdue = Boolean(application.next_follow_up_at && application.next_follow_up_at < today);
  const deadlineOverdue = Boolean(application.application_deadline && application.application_deadline < today);

  return (
    <div className="space-y-5">
      <Link href="/dashboard/applications" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#7557E8]"><ArrowLeft className="h-4 w-4" />All applications</Link>
      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div>}

      {editing ? (
        <div className="space-y-3">
          <h1 className="text-xl font-bold text-[#172554]">Edit application</h1>
          <ApplicationForm
            application={application}
            onSaved={(updated) => { setApplication(updated); setEditing(false); void load(); }}
            onCancel={() => setEditing(false)}
          />
        </div>
      ) : (
        <>
          <Card><CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start sm:p-6">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-500">{application.company_name}</p>
              <h1 className="mt-1 break-words text-2xl font-bold tracking-tight text-[#172554]">{application.role_title}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor="application-status">Application status</label>
                <select id="application-status" disabled={busy} value={application.application_status} onChange={(event) => void changeStatus(event.target.value as ApplicationStatus)} className={inputClass}>
                  {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                {application.work_arrangement && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{application.work_arrangement}</span>}
                {application.employment_type && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{application.employment_type}</span>}
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditing(true)} disabled={busy}><Pencil className="h-4 w-4" />Edit</Button>
              <Button variant="destructive" onClick={() => void remove()} disabled={busy} aria-label="Delete application"><Trash2 className="h-4 w-4" /><span className="hidden sm:inline">Delete</span></Button>
            </div>
          </CardContent></Card>

          <div className="grid gap-4 xl:grid-cols-3">
            <section className="space-y-4 xl:col-span-2">
              <Card><CardHeader><CardTitle>Opportunity details</CardTitle></CardHeader><CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Info label="Location" value={application.location} />
                  <Info label="Salary range" value={application.salary_range} />
                  <Info label="Date applied" value={formatApplicationDate(application.applied_at)} />
                  <Info label="Added" value={formatApplicationDate(application.created_at)} />
                  <Info label="Company website" value={application.company_website} href={application.company_website || undefined} />
                  <Info label="Opportunity URL" value={application.opportunity_url} href={application.opportunity_url || undefined} />
                  <Info label="Linked resume" value={linkedResume?.title || (application.linked_resume_id ? "Linked resume unavailable" : "None")} href={linkedResume ? `/dashboard/resumes/${linkedResume.id}` : undefined} />
                  <Info label="Linked cover letter" value={linkedCoverLetter?.title || (application.linked_cover_letter_id ? "Linked cover letter unavailable" : "None")} href={linkedCoverLetter ? `/dashboard/cover-letters/${linkedCoverLetter.id}` : undefined} />
                </div>
                {application.job_description && <div><h2 className="text-sm font-semibold text-slate-700">Job description</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{application.job_description}</p></div>}
                {application.personal_notes && <div><h2 className="text-sm font-semibold text-slate-700">Personal notes</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{application.personal_notes}</p></div>}
              </CardContent></Card>

              <Card><CardHeader><CardTitle>Activity timeline</CardTitle></CardHeader><CardContent>
                <form onSubmit={addEvent} className="mb-5 grid gap-2 sm:grid-cols-[12rem_1fr_auto]">
                  <label className="sr-only" htmlFor="activity-type">Activity type</label>
                  <select id="activity-type" value={eventType} onChange={(event) => setEventType(event.target.value)} className={inputClass}>
                    <option value="note_added">Timeline note</option>
                    <option value="interview_scheduled">Interview scheduled</option>
                    <option value="assessment_received">Assessment received</option>
                  </select>
                  <label className="sr-only" htmlFor="activity-description">Activity description</label>
                  <input id="activity-description" required maxLength={2000} value={eventDescription} onChange={(event) => setEventDescription(event.target.value)} className={inputClass} placeholder="Add a note or activity detail" />
                  <Button type="submit" variant="outline" disabled={busy || !eventDescription.trim()}>Add</Button>
                </form>
                {events.length === 0 ? <p className="py-4 text-sm text-slate-500">Application events will appear here.</p> : (
                  <ol className="space-y-4">
                    {events.map((item) => (
                      <li key={item.id} className="relative border-l-2 border-violet-100 pl-4">
                        <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-[#7557E8]" />
                        <p className="text-sm font-semibold text-slate-800">{eventLabels[item.event_type]}</p>
                        <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-600">{item.description}</p>
                        {item.previous_status && item.new_status && <p className="mt-1 text-xs text-slate-500">{statusLabels[item.previous_status]} → {statusLabels[item.new_status]}</p>}
                        <time className="mt-1 block text-xs text-slate-400">{formatApplicationTimestamp(item.created_at)}</time>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent></Card>
            </section>

            <aside className="space-y-4">
              <Card><CardHeader><CardTitle>Follow-up</CardTitle></CardHeader><CardContent>
                {application.next_follow_up_at ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className={`flex items-center gap-2 text-sm ${followUpOverdue ? "font-semibold text-red-600" : "text-slate-700"}`}><Clock3 className="h-4 w-4" />{formatApplicationDate(application.next_follow_up_at)}{followUpOverdue ? " · Overdue" : ""}</p>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void completeFollowUp()}>Mark complete</Button>
                  </div>
                ) : <p className="text-sm text-slate-500">No follow-up scheduled.</p>}
              </CardContent></Card>
              <Card><CardHeader><CardTitle>Deadline</CardTitle></CardHeader><CardContent>
                {application.application_deadline
                  ? <p className={`flex items-center gap-2 text-sm ${deadlineOverdue ? "font-semibold text-red-600" : "text-slate-700"}`}><CalendarDays className="h-4 w-4" />{formatApplicationDate(application.application_deadline)}{deadlineOverdue ? " · Overdue" : ""}</p>
                  : <p className="text-sm text-slate-500">No deadline set.</p>}
              </CardContent></Card>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function Info({ label, value, href }: { label: string; value: string | null; href?: string }) {
  return <div className="min-w-0"><p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
    {href ? <Link href={href} className="mt-1 block truncate text-sm text-[#7557E8] hover:underline">{value}<ExternalLink className="ml-1 inline h-3 w-3" /></Link>
      : <p className="mt-1 break-words text-sm text-slate-700">{value || "Not set"}</p>}
  </div>;
}
