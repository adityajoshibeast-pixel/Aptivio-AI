"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Copy, FileText, Loader2, Plus, Trash2 } from "lucide-react";
import { authorizedFetch, ApiError } from "@/lib/api-client";
import { CANVA_RESUME_STUDIO_ENABLED } from "@/lib/canva/feature-flags";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ResumeRecord } from "@/types";

export function ResumeStudio() {
  const searchParams = useSearchParams();
  const canvaStatus = searchParams.get("canva");
  const canvaReason = searchParams.get("reason");
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResumeRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await authorizedFetch<{ resumes: ResumeRecord[] }>("/api/resumes");
      setResumes(data.resumes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load resumes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const duplicate = async (id: string) => {
    setBusyId(id);
    setError("");
    try {
      await authorizedFetch<{ resume: ResumeRecord }>(`/api/resumes/${id}/duplicate`, { method: "POST" });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to duplicate resume.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setBusyId(id);
    setError("");
    try {
      await authorizedFetch<{ deletedId: string }>(`/api/resumes/${id}`, { method: "DELETE" });
      setResumes((current) => current.filter((resume) => resume.id !== id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete resume.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#172554]">Resume Studio</h1>
          <p className="mt-1 text-sm text-slate-500">Create accurate, editable resumes for every role.</p>
        </div>
        <Link href="/dashboard/resumes/new">
          <Button variant="violet" className="gap-2"><Plus className="h-4 w-4" />Create Resume</Button>
        </Link>
      </div>

      {CANVA_RESUME_STUDIO_ENABLED && canvaStatus === "connected" && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Canva account connected! Open any resume to choose a ready-made
          template, generate a Canva design, and export it as PDF.
        </div>
      )}

      {CANVA_RESUME_STUDIO_ENABLED && canvaStatus === "error" && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          Could not connect Canva account{canvaReason ? ` (${canvaReason.replace(/_/g, " ")})` : ""}. Please try again.
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />{error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" />Loading resumes...
        </div>
      ) : resumes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F4F1FE] text-[#7557E8]">
              <FileText className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-[#172554]">Create your first resume</h2>
            <p className="mt-1 max-w-md text-sm text-slate-500">Build from your saved profile and skills, or start with a clean template.</p>
            <Link href="/dashboard/resumes/new" className="mt-5">
              <Button variant="violet" className="gap-2"><Plus className="h-4 w-4" />Create Resume</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {resumes.map((resume) => (
            <Card key={resume.id} className="overflow-hidden">
              <CardHeader className="pb-3">
                <CardTitle className="truncate">{resume.title}</CardTitle>
                <CardDescription>
                  {resume.target_role || "No target role"} · Updated {new Date(resume.updated_at).toLocaleDateString()}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Link href={`/dashboard/resumes/${resume.id}`}>
                  <Button variant="outline" className="w-full">Open Resume</Button>
                </Link>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Button variant="ghost" size="sm" disabled={busyId === resume.id} onClick={() => duplicate(resume.id)} className="gap-1.5">
                    {busyId === resume.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}Duplicate
                  </Button>
                  <Button variant="ghost" size="sm" disabled={busyId === resume.id} onClick={() => setDeleteTarget(resume)} className="gap-1.5 text-red-600 hover:bg-red-50 hover:text-red-700">
                    <Trash2 className="h-3.5 w-3.5" />Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && busyId !== deleteTarget?.id) {
            setDeleteTarget(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete resume?</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete{" "}
              <span className="font-semibold text-[#172554]">
                {deleteTarget?.title || "this resume"}
              </span>
              ? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={Boolean(deleteTarget && busyId === deleteTarget.id)}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={Boolean(deleteTarget && busyId === deleteTarget.id)}
              onClick={() => void confirmDelete()}
              className="gap-1.5"
            >
              {deleteTarget && busyId === deleteTarget.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Delete Resume
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
