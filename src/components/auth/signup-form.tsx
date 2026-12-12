"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import {
  evaluatePasswordStrength,
  signupSchema,
  type SignupFormValues,
} from "@/lib/validations/auth";
import { AGE_RANGES, COUNTRIES } from "@/lib/constants";
import {
  getFirebaseAuthErrorMessage,
  registerWithEmail,
} from "@/lib/auth";
import { authorizedFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";

export function SignupForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      country: "",
      city: "",
      phoneNumber: "",
      guardianConsent: false,
      acceptTerms: false,
    },
  });

  const passwordValue = watch("password") || "";
  const ageRangeValue = watch("ageRange");
  const isUnderage = ageRangeValue === "13-17";
  const strength = evaluatePasswordStrength(passwordValue);

  const onSubmit = async (data: SignupFormValues) => {
    setIsSubmitting(true);
    setAuthError(null);
    setSuccessMessage(null);

    try {
      await registerWithEmail({
        email: data.email,
        password: data.password,
        fullName: data.fullName,
      });

      // Persist profile to Supabase via verified API route
      await authorizedFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          fullName: data.fullName,
          country: data.country,
          city: data.city,
          ageRange: data.ageRange,
          phone: data.phoneNumber || null,
        }),
      }).catch(() => {
        // Non-blocking if migrations haven't been applied yet
      });

      setSuccessMessage(
        "Account created! A verification email has been sent. Redirecting to your dashboard..."
      );
      window.setTimeout(() => {
        router.push("/dashboard");
      }, 900);
    } catch (err) {
      setAuthError(getFirebaseAuthErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <GoogleAuthButton mode="signup" />

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-slate-200" />
        <span className="mx-3 shrink-0 text-xs font-medium uppercase tracking-wider text-slate-400">
          or sign up with email
        </span>
        <div className="flex-grow border-t border-slate-200" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {/* Full Name */}
        <div className="space-y-1.5">
          <Label htmlFor="fullName">Full name</Label>
          <Input
            id="fullName"
            placeholder="e.g. Jordan Taylor"
            autoComplete="name"
            aria-invalid={!!errors.fullName}
            {...register("fullName")}
          />
          {errors.fullName && (
            <p className="flex items-center gap-1 text-xs text-red-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {errors.fullName.message}
            </p>
          )}
        </div>

        {/* Email */}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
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

        {/* Password & Strength */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Min. 8 characters"
                autoComplete="new-password"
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

          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">Confirm password</Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Re-enter password"
                autoComplete="new-password"
                className="pr-10"
                aria-invalid={!!errors.confirmPassword}
                {...register("confirmPassword")}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                aria-label={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="flex items-center gap-1 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {errors.confirmPassword.message}
              </p>
            )}
          </div>
        </div>

        {/* Password strength indicator */}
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

        {/* Country & City */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="country">Country</Label>
            <Select
              onValueChange={(val) =>
                setValue("country", val, { shouldValidate: true })
              }
            >
              <SelectTrigger id="country" aria-invalid={!!errors.country}>
                <SelectValue placeholder="Select country" />
              </SelectTrigger>
              <SelectContent>
                {COUNTRIES.map((country) => (
                  <SelectItem key={country} value={country}>
                    {country}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.country && (
              <p className="flex items-center gap-1 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {errors.country.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="city">City</Label>
            <Input
              id="city"
              placeholder="e.g. London"
              autoComplete="address-level2"
              aria-invalid={!!errors.city}
              {...register("city")}
            />
            {errors.city && (
              <p className="flex items-center gap-1 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {errors.city.message}
              </p>
            )}
          </div>
        </div>

        {/* Age Range & Optional Phone */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ageRange">Age range</Label>
            <Select
              onValueChange={(val) =>
                setValue("ageRange", val as SignupFormValues["ageRange"], {
                  shouldValidate: true,
                })
              }
            >
              <SelectTrigger id="ageRange" aria-invalid={!!errors.ageRange}>
                <SelectValue placeholder="Select age range" />
              </SelectTrigger>
              <SelectContent>
                {AGE_RANGES.map((range) => (
                  <SelectItem key={range.value} value={range.value}>
                    {range.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.ageRange && (
              <p className="flex items-center gap-1 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {errors.ageRange.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phoneNumber">
              Phone number{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </Label>
            <Input
              id="phoneNumber"
              type="tel"
              placeholder="+44 20 7946 0958"
              autoComplete="tel"
              aria-invalid={!!errors.phoneNumber}
              {...register("phoneNumber")}
            />
            {errors.phoneNumber && (
              <p className="flex items-center gap-1 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {errors.phoneNumber.message}
              </p>
            )}
          </div>
        </div>

        {/* Underage Safeguard Banner */}
        {isUnderage && (
          <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div className="text-xs leading-relaxed text-amber-900">
                <p className="font-semibold">
                  Student Safety Mode (Ages 13–17)
                </p>
                <p className="mt-0.5">
                  To protect younger learners, public profile discovery and
                  direct messaging are disabled by default, and parent or
                  guardian consent is required.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Checkbox
                id="guardianConsent"
                checked={watch("guardianConsent")}
                onCheckedChange={(checked) =>
                  setValue("guardianConsent", checked === true, {
                    shouldValidate: true,
                  })
                }
              />
              <Label
                htmlFor="guardianConsent"
                className="text-xs font-normal leading-snug text-amber-950"
              >
                I confirm that I have parent or legal guardian permission to
                create an Aptivio AI student account.
              </Label>
            </div>
            {errors.guardianConsent && (
              <p className="flex items-center gap-1 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {errors.guardianConsent.message}
              </p>
            )}
          </div>
        )}

        {/* Terms & Privacy Consent */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-start gap-2.5">
            <Checkbox
              id="acceptTerms"
              checked={watch("acceptTerms")}
              onCheckedChange={(checked) =>
                setValue("acceptTerms", checked === true, {
                  shouldValidate: true,
                })
              }
            />
            <Label
              htmlFor="acceptTerms"
              className="text-xs font-normal leading-relaxed text-slate-600"
            >
              I agree to the{" "}
              <Dialog>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className="font-medium text-[#7557E8] underline-offset-2 hover:underline"
                  >
                    Terms of Service
                  </button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Terms of Service</DialogTitle>
                    <DialogDescription>
                      Summary of Aptivio AI&apos;s user-first platform terms.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3 text-sm leading-relaxed text-slate-600">
                    <p>
                      Accounts are authenticated securely via Firebase
                      Authentication and intended for personal career
                      exploration, skill planning, and educational guidance.
                    </p>
                  </div>
                </DialogContent>
              </Dialog>{" "}
              and{" "}
              <Dialog>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className="font-medium text-[#7557E8] underline-offset-2 hover:underline"
                  >
                    Privacy Policy
                  </button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Privacy Policy</DialogTitle>
                    <DialogDescription>
                      How Aptivio AI minimizes data collection.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3 text-sm leading-relaxed text-slate-600">
                    <p>
                      We use age ranges rather than exact birth dates to protect
                      your privacy while enabling age-appropriate safeguards.
                    </p>
                  </div>
                </DialogContent>
              </Dialog>
              .
            </Label>
          </div>
          {errors.acceptTerms && (
            <p className="flex items-center gap-1 text-xs text-red-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {errors.acceptTerms.message}
            </p>
          )}
        </div>

        {authError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <Button
          type="submit"
          variant="violet"
          size="lg"
          className="w-full"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating account...
            </>
          ) : (
            "Create Account"
          )}
        </Button>

        <p className="text-center text-xs text-slate-500">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#7557E8] hover:underline"
          >
            Log in
          </Link>
        </p>
      </form>
    </div>
  );
}
