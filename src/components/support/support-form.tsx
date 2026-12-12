"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import {
  SUPPORT_CATEGORIES,
  SUPPORT_LIMITS,
  supportSubmissionSchema,
  type SupportSubmissionValues,
} from "@/lib/validations/support";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

export function SupportForm() {
  const [submitting, setSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<SupportSubmissionValues>({
    resolver: zodResolver(supportSubmissionSchema),
    defaultValues: {
      fullName: "",
      email: "",
      subject: "",
      category: "Account",
      message: "",
      website: "",
    },
  });

  const messageValue = watch("message") || "";
  const subjectValue = watch("subject") || "";

  const onSubmit = async (values: SupportSubmissionValues) => {
    if (submitting) return;
    setSubmitting(true);
    setSubmittedMessage(null);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const data = (await response.json().catch(() => null)) as
        | { accepted?: boolean; message?: string; error?: string }
        | null;

      if (!response.ok || !data?.accepted) {
        setErrorMessage(
          data?.error || "We could not send your message right now. Please try again."
        );
        return;
      }

      setSubmittedMessage(
        data.message || "Your support request has been sent. We will reply to your email address."
      );
      reset();
    } catch {
      setErrorMessage(
        "Unable to reach the server. Please check your connection and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="rounded-2xl border border-slate-200/90 bg-white shadow-soft">
      <CardContent className="p-6 sm:p-8">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          {/* Honeypot anti-spam field */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="support-website">Website</label>
            <input
              id="support-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              {...register("website")}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="support-full-name">Full name</Label>
              <Input
                id="support-full-name"
                autoComplete="name"
                maxLength={SUPPORT_LIMITS.fullNameMax}
                placeholder="Your full name"
                aria-invalid={Boolean(errors.fullName)}
                {...register("fullName")}
              />
              {errors.fullName && (
                <p role="alert" className="text-xs text-red-600">
                  {errors.fullName.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="support-email">Email address</Label>
              <Input
                id="support-email"
                type="email"
                autoComplete="email"
                maxLength={SUPPORT_LIMITS.emailMax}
                placeholder="you@example.com"
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
              {errors.email && (
                <p role="alert" className="text-xs text-red-600">
                  {errors.email.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="support-category">Category</Label>
              <select
                id="support-category"
                aria-invalid={Boolean(errors.category)}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition-colors focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15"
                {...register("category")}
              >
                {SUPPORT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p role="alert" className="text-xs text-red-600">
                  {errors.category.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="support-subject">Subject</Label>
                <span className="text-[11px] text-slate-400">
                  {subjectValue.length}/{SUPPORT_LIMITS.subjectMax}
                </span>
              </div>
              <Input
                id="support-subject"
                maxLength={SUPPORT_LIMITS.subjectMax}
                placeholder="Brief summary of your question"
                aria-invalid={Boolean(errors.subject)}
                {...register("subject")}
              />
              {errors.subject && (
                <p role="alert" className="text-xs text-red-600">
                  {errors.subject.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="support-message">Message</Label>
              <span className="text-[11px] text-slate-400">
                {messageValue.length}/{SUPPORT_LIMITS.messageMax}
              </span>
            </div>
            <textarea
              id="support-message"
              rows={6}
              maxLength={SUPPORT_LIMITS.messageMax}
              placeholder="Describe how we can help. Do not include passwords, authentication tokens, or sensitive personal records."
              aria-invalid={Boolean(errors.message)}
              className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#7557E8] focus:ring-2 focus:ring-[#7557E8]/15"
              {...register("message")}
            />
            {errors.message && (
              <p role="alert" className="text-xs text-red-600">
                {errors.message.message}
              </p>
            )}
          </div>

          {submittedMessage && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{submittedMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-md text-xs leading-relaxed text-slate-500">
              By submitting this form, you agree that we may use your contact details and
              message solely to respond to your request. See our{" "}
              <Link href="/privacy-policy" className="font-medium text-[#7557E8] hover:underline">
                Privacy Policy
              </Link>
              . Do not share passwords or secret tokens.
            </p>

            <Button
              type="submit"
              variant="violet"
              disabled={submitting}
              className="shrink-0 gap-2 sm:min-w-[160px]"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Send message
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
