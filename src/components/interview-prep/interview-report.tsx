"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MessageSquareText,
  Target,
} from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { InterviewFinalReport, InterviewSessionDetail } from "@/types";

interface SessionResult extends InterviewSessionDetail {
  questions: Array<InterviewSessionDetail["questions"][number]>;
}

export function InterviewReport({ sessionId }: { sessionId: string }) {
  const [report, setReport] = useState<InterviewFinalReport | null>(null);
  const [session, setSession] = useState<SessionResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [reportResult, sessionResult] = await Promise.all([
        authorizedFetch<{ report: InterviewFinalReport }>(`/api/interview-sessions/${sessionId}/report`),
        authorizedFetch<{ session: SessionResult }>(`/api/interview-sessions/${sessionId}`),
      ]);
      setReport(reportResult.report);
      setSession(sessionResult.session);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load the interview report.");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => { void load(); }, [load]);

  if (loading) return <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" />Loading final report...</div>;
  if (!report || !session) {
    return <div className="mx-auto max-w-2xl space-y-4"><div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error || "Report is unavailable."}</div><div className="flex gap-2"><Button variant="outline" onClick={() => void load()}>Retry</Button><Link href="/dashboard/interview-prep"><Button variant="ghost">Back to sessions</Button></Link></div></div>;
  }

  const answers = session.questions.filter((question) => question.answer?.answered_at);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link href="/dashboard/interview-prep" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#172554]"><ArrowLeft className="h-3.5 w-3.5" />Interview Preparation</Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#172554]">Interview practice report</h1>
          <p className="mt-1 text-sm text-slate-500">{session.job_title}{session.company_name ? ` · ${session.company_name}` : ""} · {answers.length} answer{answers.length === 1 ? "" : "s"} reviewed</p>
        </div>
        <Link href={`/dashboard/interview-prep/new?from=${session.id}`}><Button variant="outline">Practice this setup again</Button></Link>
      </header>

      <Card className="overflow-hidden border-[#172554]">
        <CardContent className="flex flex-col justify-between gap-4 bg-[#172554] p-6 text-white sm:flex-row sm:items-center sm:p-8">
          <div><p className="text-xs font-semibold uppercase tracking-wider text-sky-200">Overall coaching score</p><p className="mt-2 text-4xl font-bold">{report.overallPerformanceScore}<span className="text-lg font-medium text-slate-300"> / 10</span></p><p className="mt-2 max-w-xl text-xs leading-5 text-slate-300">This score summarizes practice feedback. It is an educational estimate, not an objective hiring measure or selection prediction.</p></div>
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10"><Target className="h-7 w-7 text-sky-300" /></div>
        </CardContent>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        <ReportList title="Strongest answers" items={report.strongestAnswers.map((item) => `Q${item.questionOrder}: ${item.summary}`)} icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />} />
        <ReportList title="Areas to develop" items={report.areasForImprovement} icon={<Target className="h-4 w-4 text-amber-600" />} />
      </div>

      <Card>
        <CardHeader><CardTitle>Communication feedback</CardTitle><CardDescription>Structure, clarity, and how you explain your thinking.</CardDescription></CardHeader>
        <CardContent><p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{report.communicationFeedback}</p></CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Role-specific feedback</CardTitle><CardDescription>How your submitted answers addressed this role and interview format.</CardDescription></CardHeader>
        <CardContent><p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{report.roleSpecificFeedback}</p></CardContent>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        <ReportList title="Recommended topics to study" items={report.recommendedTopics} icon={<BookOpen className="h-4 w-4 text-[#0284C7]" />} />
        <ReportList title="Action plan" items={report.improvementPlan} icon={<ClipboardList className="h-4 w-4 text-[#7557E8]" />} numbered />
      </div>

      <section className="space-y-4">
        <div><h2 className="text-lg font-bold text-[#172554]">Question-by-question review</h2><p className="mt-1 text-xs text-slate-500">Your original answer is shown separately from AI feedback and suggestions.</p></div>
        {session.questions.map((question) => {
          const answer = question.answer;
          if (!answer?.answered_at) return null;
          return (
            <Card key={question.id}>
              <CardHeader><div className="flex items-center justify-between gap-3"><CardDescription>Question {question.question_order}</CardDescription>{answer.score !== null && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-800">{answer.score}/10</span>}</div><CardTitle className="pt-1 text-base leading-6">{question.question_text}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl bg-slate-50 p-4"><h3 className="text-xs font-semibold text-slate-700">Your submitted answer</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{answer.answer_text}</p></div>
                {answer.evaluation && <div className="grid gap-4 sm:grid-cols-2">
                  <div><h3 className="text-xs font-semibold text-emerald-800">Strengths</h3><ul className="mt-2 space-y-1.5">{answer.evaluation.strengths.map((item, index) => <li key={index} className="text-sm leading-5 text-slate-600">• {item}</li>)}</ul></div>
                  <div><h3 className="text-xs font-semibold text-amber-800">Areas to improve</h3>{answer.evaluation.areasForImprovement.length ? <ul className="mt-2 space-y-1.5">{answer.evaluation.areasForImprovement.map((item, index) => <li key={index} className="text-sm leading-5 text-slate-600">• {item}</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">No specific items noted.</p>}</div>
                  <div className="rounded-xl border border-sky-100 bg-sky-50 p-4 sm:col-span-2"><h3 className="flex items-center gap-2 text-xs font-semibold text-sky-950"><MessageSquareText className="h-4 w-4" />AI suggested answer</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{answer.evaluation.suggestedAnswer}</p></div>
                </div>}
              </CardContent>
            </Card>
          );
        })}
      </section>
    </div>
  );
}

function ReportList({
  title,
  items,
  icon,
  numbered = false,
}: {
  title: string;
  items: string[];
  icon: React.ReactNode;
  numbered?: boolean;
}) {
  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base">{icon}{title}</CardTitle></CardHeader>
      <CardContent>
        {items.length ? <ol className="space-y-2.5">{items.map((item, index) => <li key={`${index}-${item}`} className="flex gap-2.5 text-sm leading-5 text-slate-600">{numbered ? <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F4F1FE] text-[10px] font-bold text-[#7557E8]">{index + 1}</span> : <span aria-hidden="true" className="text-slate-300">•</span>}<span>{item}</span></li>)}</ol> : <p className="text-sm text-slate-500">No specific items noted.</p>}
      </CardContent>
    </Card>
  );
}
