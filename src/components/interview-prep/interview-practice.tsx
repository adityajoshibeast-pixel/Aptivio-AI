"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  MessageSquareText,
  Play,
  RefreshCw,
  Send,
  Square,
} from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  InterviewAnswerRecord,
  InterviewEvaluation,
  InterviewQuestionRecord,
  InterviewSessionDetail,
} from "@/types";

interface QuestionWithAnswer extends InterviewQuestionRecord {
  answer: InterviewAnswerRecord | null;
}

interface SessionResult extends InterviewSessionDetail {
  questions: QuestionWithAnswer[];
}

const textAreaClass = "min-h-48 w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm leading-7 text-slate-700 outline-none focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15";

function updateQuestionAnswer(
  current: SessionResult | null,
  questionId: string,
  update: (answer: InterviewAnswerRecord) => InterviewAnswerRecord
): SessionResult | null {
  if (!current) return current;
  return {
    ...current,
    questions: current.questions.map((question) =>
      question.id === questionId && question.answer
        ? { ...question, answer: update(question.answer) }
        : question
    ),
  };
}

export function InterviewPractice({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [detail, setDetail] = useState<SessionResult | null>(null);
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [autosaving, setAutosaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestSequence = useRef(0);

  const loadSession = useCallback(async () => {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError("");
    try {
      const result = await authorizedFetch<{ session: SessionResult }>(`/api/interview-sessions/${sessionId}`);
      if (requestId !== requestSequence.current) return;
      setDetail(result.session);
      setDraftAnswers(Object.fromEntries(result.session.questions.map((question) => [
        question.id,
        question.answer?.answer_text || "",
      ])));
      const nextQuestion = result.session.questions.findIndex((question) => !question.answer?.answered_at);
      setCurrentIndex(nextQuestion >= 0 ? nextQuestion : 0);
    } catch (err) {
      if (requestId !== requestSequence.current) return;
      setError(err instanceof ApiError ? err.message : "Failed to load this interview session.");
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => { void loadSession(); }, [loadSession]);

  const question = detail?.questions[currentIndex] || null;
  const draftText = question ? draftAnswers[question.id] ?? question.answer?.answer_text ?? "" : "";
  const isCurrentAnswerSubmitted = Boolean(
    question?.answer?.answered_at && draftText === question.answer.answer_text
  );
  const answeredCount = detail?.questions.filter((item) => item.answer?.answered_at).length || 0;
  const progress = detail?.questions.length ? Math.round((answeredCount / detail.questions.length) * 100) : 0;

  const persistDraft = useCallback(async (item: QuestionWithAnswer, answerText: string) => {
    if (!detail || !item.answer || detail.status !== "in_progress" || answerText === item.answer.answer_text) return true;
    setAutosaving(true);
    try {
      const result = await authorizedFetch<{ answer: InterviewAnswerRecord }>(
        `/api/interview-sessions/${sessionId}/answers/${item.answer.id}`,
        { method: "PATCH", body: JSON.stringify({ answerText }) }
      );
      setDetail((current) => updateQuestionAnswer(current, item.id, () => result.answer));
      setNotice("Draft answer saved.");
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your draft answer.");
      return false;
    } finally {
      setAutosaving(false);
    }
  }, [detail, sessionId]);

  useEffect(() => {
    if (!question || !question.answer || detail?.status !== "in_progress" || loading) return;
    if (draftText === question.answer.answer_text) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const activeQuestion = question;
    const activeText = draftText;
    saveTimer.current = setTimeout(() => {
      void persistDraft(activeQuestion, activeText);
    }, 900);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [detail?.status, draftText, loading, persistDraft, question]);

  const navigateQuestion = async (nextIndex: number) => {
    if (!detail || nextIndex < 0 || nextIndex >= detail.questions.length) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (question && !(await persistDraft(question, draftText))) return;
    setError("");
    setNotice("");
    setCurrentIndex(nextIndex);
  };

  const generateQuestions = async () => {
    setGenerating(true);
    setError("");
    try {
      await authorizedFetch(`/api/interview-sessions/${sessionId}/generate-questions`, { method: "POST" });
      await loadSession();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to generate questions.");
    } finally {
      setGenerating(false);
    }
  };

  const evaluate = async (questionId: string) => {
    setEvaluating(true);
    setError("");
    try {
      const result = await authorizedFetch<{ evaluation: InterviewEvaluation; score: number }>(
        `/api/interview-sessions/${sessionId}/evaluate`,
        { method: "POST", body: JSON.stringify({ questionId }) }
      );
      setDetail((current) => updateQuestionAnswer(current, questionId, (answer) => ({
        ...answer,
        evaluation: result.evaluation,
        score: result.score,
      })));
      setNotice("Feedback is ready. Scores are coaching estimates.");
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Feedback could not be generated. Your answer is saved.");
      return false;
    } finally {
      setEvaluating(false);
    }
  };

  const submitAnswer = async () => {
    if (!question || !draftText.trim()) {
      setError("Write an answer before submitting.");
      return;
    }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const result = await authorizedFetch<{ answer: InterviewAnswerRecord }>(
        `/api/interview-sessions/${sessionId}/answers`,
        { method: "POST", body: JSON.stringify({ questionId: question.id, answerText: draftText }) }
      );
      setDraftAnswers((current) => ({ ...current, [question.id]: result.answer.answer_text }));
      setDetail((current) => updateQuestionAnswer(current, question.id, () => result.answer));
      setNotice("Answer submitted. Preparing feedback...");
      const succeeded = await evaluate(question.id);
      if (!succeeded) setNotice("Answer saved. Retry feedback when you are ready.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to submit your answer.");
    } finally {
      setSubmitting(false);
    }
  };

  const complete = async () => {
    if (!detail || !answeredCount) {
      setError("Submit at least one answer before ending the interview.");
      return;
    }
    const unanswered = detail.questions.length - answeredCount;
    if (unanswered && !window.confirm(`${unanswered} question${unanswered === 1 ? "" : "s"} will be left unanswered. End and review the completed answers?`)) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (question && !(await persistDraft(question, draftText))) return;
    setCompleting(true);
    setError("");
    try {
      await authorizedFetch(`/api/interview-sessions/${sessionId}/complete`, { method: "POST" });
      router.push(`/dashboard/interview-prep/${sessionId}/report`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to complete the interview.");
    } finally {
      setCompleting(false);
    }
  };

  const leaveSession = async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (question && !(await persistDraft(question, draftText))) return;
    router.push("/dashboard/interview-prep");
  };

  if (loading) return <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" />Loading interview session...</div>;
  if (!detail) return <div className="space-y-4"><div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error || "Interview session is unavailable."}</div><Link href="/dashboard/interview-prep"><Button variant="outline">Back to sessions</Button></Link></div>;

  if (!detail.questions.length) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <Link href="/dashboard/interview-prep" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500"><ArrowLeft className="h-3.5 w-3.5" />Interview Preparation</Link>
        <Card><CardHeader><CardTitle>{detail.job_title}</CardTitle><CardDescription>Your setup is saved; interview questions have not been generated yet.</CardDescription></CardHeader><CardContent className="space-y-4">
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <Button variant="violet" onClick={() => void generateQuestions()} disabled={generating} className="gap-2">{generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <SparklesIcon />}Retry question generation</Button>
        </CardContent></Card>
      </div>
    );
  }

  if (detail.status === "completed") {
    return <div className="mx-auto max-w-2xl"><Card><CardHeader><CardTitle>Interview completed</CardTitle><CardDescription>Your practice answers are ready to review.</CardDescription></CardHeader><CardContent><Link href={`/dashboard/interview-prep/${sessionId}/report`}><Button variant="violet">View final report</Button></Link></CardContent></Card></div>;
  }

  if (!question || !question.answer) {
    return <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Interview data is incomplete. Reload the session to restore progress.</div>;
  }

  const visibleEvaluation = isCurrentAnswerSubmitted ? question.answer.evaluation : null;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <button type="button" onClick={() => void leaveSession()} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#172554]"><ArrowLeft className="h-3.5 w-3.5" />All sessions</button>
          <h1 className="mt-2 text-xl font-bold tracking-tight text-[#172554]">{detail.job_title}{detail.company_name ? ` · ${detail.company_name}` : ""}</h1>
          <p className="mt-1 text-xs text-slate-500">{detail.interview_type.replace("-", " ")} interview · {detail.difficulty} · Feedback is educational, not a hiring prediction.</p>
        </div>
        <Button variant="outline" onClick={() => void complete()} disabled={completing || !answeredCount} className="gap-2">{completing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Square className="h-3.5 w-3.5" />}End Interview</Button>
      </header>

      <Card><CardContent className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 text-xs"><span className="font-semibold text-[#172554]">Progress</span><span className="text-slate-500">{answeredCount} of {detail.questions.length} submitted</span></div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#7557E8] transition-all" style={{ width: `${progress}%` }} /></div>
      </CardContent></Card>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
      {notice && !error && <p role="status" className="text-xs text-slate-500">{autosaving ? "Saving answer..." : notice}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_230px]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <CardDescription>Question {currentIndex + 1} of {detail.questions.length}</CardDescription>
                {question.answer.answered_at && <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />Submitted</span>}
              </div>
              <CardTitle className="pt-2 text-xl leading-8">{question.question_text}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="block space-y-2">
                <span className="text-xs font-medium text-slate-600">Your answer</span>
                <textarea value={draftText} onChange={(event) => {
                  setDraftAnswers((current) => ({ ...current, [question.id]: event.target.value }));
                  setNotice("");
                }} disabled={detail.status !== "in_progress" || submitting} maxLength={4000} className={textAreaClass} placeholder="Take a moment to structure your answer. Your draft is saved as you write." />
                <span className="block text-right text-[11px] text-slate-400">{draftText.length}/4000 characters</span>
              </label>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <p className="text-[11px] text-slate-500">{autosaving ? "Saving draft..." : "Draft answers are autosaved."}</p>
                <Button variant="violet" onClick={() => void submitAnswer()} disabled={submitting || evaluating || !draftText.trim()} className="gap-2">
                  {submitting || evaluating ? <Loader2 className="h-4 w-4 animate-spin" /> : isCurrentAnswerSubmitted ? <RefreshCw className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                  {submitting ? "Saving answer..." : evaluating ? "Evaluating..." : isCurrentAnswerSubmitted ? "Update and resubmit" : "Submit answer"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {visibleEvaluation && (
            <Card className="border-violet-200">
              <CardHeader><div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center"><div><CardTitle>Coaching feedback</CardTitle><CardDescription>Estimated scores are for practice and reflection only.</CardDescription></div><span className="rounded-full bg-violet-50 px-3 py-1 text-sm font-bold text-violet-800">{visibleEvaluation.overallScore}/10</span></div></CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Score label="Relevance" score={visibleEvaluation.relevance} />
                  <Score label="Clarity" score={visibleEvaluation.clarity} />
                  <Score label="Communication" score={visibleEvaluation.communication} />
                  {visibleEvaluation.technicalAccuracy !== null && <Score label="Technical accuracy" score={visibleEvaluation.technicalAccuracy} />}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FeedbackList title="Strengths" items={visibleEvaluation.strengths} tone="green" />
                  <FeedbackList title="Areas to develop" items={visibleEvaluation.areasForImprovement} tone="amber" />
                </div>
                <div className="rounded-xl border border-sky-100 bg-sky-50 p-4">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-sky-950"><MessageSquareText className="h-4 w-4" />Suggested answer <span className="text-[10px] font-normal text-sky-800">AI suggestion — not your original response</span></h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{visibleEvaluation.suggestedAnswer}</p>
                </div>
              </CardContent>
            </Card>
          )}
          {isCurrentAnswerSubmitted && !visibleEvaluation && (
            <Card><CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="text-sm font-semibold text-[#172554]">Your answer is saved</p><p className="mt-1 text-xs text-slate-500">Feedback is not available yet. You can retry without submitting again.</p></div>
              <Button variant="outline" onClick={() => void evaluate(question.id)} disabled={evaluating} className="gap-2">{evaluating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Retry feedback</Button>
            </CardContent></Card>
          )}

          <div className="flex justify-between gap-3">
            <Button variant="outline" onClick={() => void navigateQuestion(currentIndex - 1)} disabled={currentIndex === 0 || autosaving} className="gap-2"><ArrowLeft className="h-4 w-4" />Previous</Button>
            <Button variant="outline" onClick={() => void navigateQuestion(currentIndex + 1)} disabled={currentIndex >= detail.questions.length - 1 || autosaving} className="gap-2">Next question<ArrowRight className="h-4 w-4" /></Button>
          </div>
        </div>

        <Card className="h-fit lg:sticky lg:top-4">
          <CardHeader className="pb-3"><CardTitle className="text-base">Question list</CardTitle><CardDescription>Choose any question to review or continue.</CardDescription></CardHeader>
          <CardContent className="grid grid-cols-5 gap-2 lg:grid-cols-3">
            {detail.questions.map((item, index) => {
              const isSelected = index === currentIndex;
              const submitted = Boolean(item.answer?.answered_at && draftAnswers[item.id] === item.answer.answer_text);
              return <button key={item.id} type="button" aria-label={`Go to question ${index + 1}${submitted ? ", answered" : ""}`} aria-current={isSelected ? "step" : undefined} onClick={() => void navigateQuestion(index)} disabled={autosaving} className={`flex h-10 items-center justify-center rounded-lg border text-xs font-semibold transition-colors ${isSelected ? "border-[#7557E8] bg-[#F4F1FE] text-[#5B3AC8]" : submitted ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"}`}>{index + 1}</button>;
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Score({ label, score }: { label: string; score: number }) {
  return <div className="rounded-lg border border-slate-100 bg-slate-50 p-3"><p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 text-lg font-bold text-[#172554]">{score}<span className="text-xs font-medium text-slate-400">/10</span></p></div>;
}

function FeedbackList({ title, items, tone }: { title: string; items: string[]; tone: "green" | "amber" }) {
  return <div><h3 className={`text-xs font-semibold ${tone === "green" ? "text-emerald-800" : "text-amber-800"}`}>{title}</h3>{items.length ? <ul className="mt-2 space-y-2">{items.map((item, index) => <li key={`${index}-${item}`} className="text-sm leading-5 text-slate-600">• {item}</li>)}</ul> : <p className="mt-2 text-xs text-slate-500">No specific items noted.</p>}</div>;
}

function SparklesIcon() {
  return <ClipboardCheck className="h-4 w-4" />;
}
