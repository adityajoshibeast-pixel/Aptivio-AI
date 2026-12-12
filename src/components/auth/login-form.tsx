"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { loginSchema, type LoginFormValues } from "@/lib/validations/auth";
import {
  getFirebaseAuthErrorMessage,
  loginWithEmail,
  sendPasswordReset,
} from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";

export function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  // Forgot password modal state
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      rememberMe: false,
    },
  });

  const onSubmit = async (data: LoginFormValues) => {
    setIsSubmitting(true);
    setAuthFeedback(null);

    try {
      await loginWithEmail({
        email: data.email,
        password: data.password,
        rememberMe: data.rememberMe,
      });

      setAuthFeedback({
        type: "success",
        message: "Signed in successfully. Opening your dashboard...",
      });
      router.push("/dashboard");
    } catch (err) {
      setAuthFeedback({
        type: "error",
        message: getFirebaseAuthErrorMessage(err),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim() || !resetEmail.includes("@")) {
      setResetFeedback({
        type: "error",
        message: "Please enter a valid email address.",
      });
      return;
    }

    setResetLoading(true);
    setResetFeedback(null);
    try {
      await sendPasswordReset(resetEmail.trim());
      setResetFeedback({
        type: "success",
        message: `Password reset email sent to ${resetEmail.trim()}. Check your inbox (and spam folder).`,
      });
    } catch (err) {
      setResetFeedback({
        type: "error",
        message: getFirebaseAuthErrorMessage(err),
      });
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <GoogleAuthButton mode="login" />

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-slate-200" />
        <span className="mx-3 shrink-0 text-xs font-medium uppercase tracking-wider text-slate-400">
          or log in with email
        </span>
        <div className="flex-grow border-t border-slate-200" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">Email address</Label>
          <Input
            id="login-email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            aria-invalid={!!errors.email}
            {...register("email")}
          />
          {errors.email && (
            <p className="flex items-center gap-1 text-xs text-red-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password</Label>
            <Dialog
              onOpenChange={() => {
                // Reset the one-off form state whenever the dialog opens or
                // closes so a previous success/error never leaks into a later
                // password-reset attempt.
                setResetEmail("");
                setResetFeedback(null);
              }}
            >
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="text-xs font-medium text-[#7557E8] hover:underline"
                >
                  Forgot password?
                </button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Reset your password</DialogTitle>
                  <DialogDescription>
                    Enter your account email address and we will send you a
                    Firebase password reset link.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleResetSubmit} noValidate className="space-y-4 pt-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="reset-email">Email address</Label>
                    <Input
                      id="reset-email"
                      type="email"
                      placeholder="you@example.com"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                    />
                  </div>
                  {resetFeedback && (
                    <p
                      role={resetFeedback.type === "error" ? "alert" : "status"}
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        resetFeedback.type === "error"
                          ? "border-red-200 bg-red-50 text-red-700"
                          : "border-emerald-200 bg-emerald-50 text-emerald-800"
                      }`}
                    >
                      {resetFeedback.message}
                    </p>
                  )}
                  <Button
                    type="submit"
                    variant="violet"
                    className="w-full"
                    disabled={resetLoading}
                  >
                    {resetLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Sending reset email...
                      </>
                    ) : (
                      "Send Reset Link"
                    )}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              className="pr-10"
              aria-invalid={!!errors.password}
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

        <div className="flex items-center gap-2.5">
          <Checkbox
            id="rememberMe"
            checked={watch("rememberMe")}
            onCheckedChange={(checked) =>
              setValue("rememberMe", checked === true)
            }
          />
          <Label
            htmlFor="rememberMe"
            className="text-xs font-normal text-slate-600"
          >
            Remember me on this device
          </Label>
        </div>

        {authFeedback && (
          <div
            role={authFeedback.type === "error" ? "alert" : "status"}
            className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              authFeedback.type === "error"
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {authFeedback.type === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{authFeedback.message}</span>
          </div>
        )}

        <Button
          type="submit"
          variant="default"
          size="lg"
          className="w-full"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            "Log In"
          )}
        </Button>

        <p className="text-center text-xs text-slate-500">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-semibold text-[#7557E8] hover:underline"
          >
            Sign up for free
          </Link>
        </p>
      </form>
    </div>
  );
}
