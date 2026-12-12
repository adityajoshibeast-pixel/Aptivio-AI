"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import {
  evaluatePasswordStrength,
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from "@/lib/validations/auth";
import {
  completePasswordReset,
  getFirebaseAuthErrorMessage,
  verifyResetCode,
} from "@/lib/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const oobCode = searchParams.get("oobCode");

  const [verifying, setVerifying] = useState(true);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const passwordValue = watch("password") || "";
  const strength = evaluatePasswordStrength(passwordValue);

  useEffect(() => {
    if (!oobCode) {
      setCodeError(
        "Missing or invalid password reset code. Please request a new reset link from the login page."
      );
      setVerifying(false);
      return;
    }

    verifyResetCode(oobCode)
      .then((email) => {
        setAccountEmail(email);
      })
      .catch((err) => {
        setCodeError(getFirebaseAuthErrorMessage(err));
      })
      .finally(() => {
        setVerifying(false);
      });
  }, [oobCode]);

  const onSubmit = async (data: ResetPasswordFormValues) => {
    if (!oobCode) return;
    setIsSubmitting(true);
    setCodeError(null);
    try {
      await completePasswordReset(oobCode, data.password);
      setSubmitSuccess(true);
      window.setTimeout(() => {
        router.push("/login");
      }, 1500);
    } catch (err) {
      setCodeError(getFirebaseAuthErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (verifying) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-[#7557E8]" />
        <p className="text-sm">Validating password reset link...</p>
      </div>
    );
  }

  if (codeError && !accountEmail) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{codeError}</span>
        </div>
        <Button variant="default" asChild className="w-full">
          <Link href="/login">Back to Log In</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {accountEmail && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Resetting password for{" "}
          <span className="font-semibold text-[#172554]">{accountEmail}</span>
        </p>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="reset-new-password">New password</Label>
        <div className="relative">
          <Input
            id="reset-new-password"
            type={showPassword ? "text" : "password"}
            placeholder="Min. 8 characters"
            className="pr-10"
            {...register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
        {errors.password && (
          <p className="flex items-center gap-1 text-xs text-red-600">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {errors.password.message}
          </p>
        )}
      </div>

      {passwordValue.length > 0 && (
        <div className="space-y-1.5 rounded-lg bg-slate-50 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Password strength</span>
            <span className="font-semibold text-[#172554]">
              {strength.label}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((bar) => (
              <div
                key={bar}
                className={`h-1.5 rounded-full transition-colors ${
                  strength.score >= bar ? strength.colorClass : "bg-slate-200"
                }`}
              />
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="reset-confirm-password">Confirm new password</Label>
        <Input
          id="reset-confirm-password"
          type={showPassword ? "text" : "password"}
          placeholder="Re-enter new password"
          {...register("confirmPassword")}
        />
        {errors.confirmPassword && (
          <p className="flex items-center gap-1 text-xs text-red-600">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {errors.confirmPassword.message}
          </p>
        )}
      </div>

      {codeError && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{codeError}</span>
        </div>
      )}

      {submitSuccess && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Password updated! Redirecting to log in...
        </div>
      )}

      <Button
        type="submit"
        variant="violet"
        size="lg"
        className="w-full"
        disabled={isSubmitting || submitSuccess}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Updating password...
          </>
        ) : (
          "Update Password"
        )}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose a strong password for your Aptivio AI account."
    >
      <Suspense
        fallback={
          <div className="py-6 text-center text-sm text-slate-500">
            Loading...
          </div>
        }
      >
        <ResetPasswordContent />
      </Suspense>
    </AuthShell>
  );
}
