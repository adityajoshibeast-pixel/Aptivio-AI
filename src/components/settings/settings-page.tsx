"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { ALLOWED_REMINDER_DAYS, DEFAULT_NOTIFICATION_PREFERENCES } from "@/lib/notifications/preferences";
import { AGE_RANGES, COUNTRIES } from "@/lib/constants";
import { settingsProfileSchema, settingsNotificationSchema, ACCOUNT_ACTIONS, type AccountActionKey, type SettingsProfileFormValues, type SettingsNotificationFormValues } from "@/lib/validations/settings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, CheckCircle2, Globe, MapPin, Phone, ShieldCheck, User } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import type { AgeRange, DbUserProfile, NotificationPreferences } from "@/types";
import { sendPasswordReset, resendVerificationEmail, logout } from "@/lib/auth";
import { useRouter } from "next/navigation";

export function SettingsPage() {
  const { user, isEmailVerified } = useAuth();
  const router = useRouter();

  // --- Profile form state ---
  const [profile, setProfile] = useState<DbUserProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // --- Notification form state ---
  const [notifications, setNotifications] = useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);
  const [notifError, setNotifError] = useState<string | null>(null);

  // --- Account action state ---
  const [accountAction, setAccountAction] = useState<AccountActionKey | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Load profile
  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    setLoadingProfile(true);
    setProfileError(null);
    try {
      const data = await authorizedFetch<{ profile: DbUserProfile }>("/api/profile");
      setProfile(data.profile);
    } catch (err) {
      setProfileError("Failed to load profile.");
    } finally {
      setLoadingProfile(false);
    }
  };

  // Load notification preferences
  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = async () => {
    setLoadingNotifications(true);
    setNotifError(null);
    try {
      const result = await authorizedFetch<{ preferences: NotificationPreferences }>("/api/notifications/preferences");
      setNotifications(result.preferences);
    } catch (err) {
      setNotifError("Failed to load notification preferences.");
    } finally {
      setLoadingNotifications(false);
    }
  };

  // --- Profile form helpers ---
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<z.input<typeof settingsProfileSchema>, any, SettingsProfileFormValues>({
    resolver: zodResolver(settingsProfileSchema),
    defaultValues: {
      fullName: profile?.full_name || "",
      ageRange: profile?.age_range || "25-34",
      country: profile?.country || "",
      city: profile?.city || "",
      phoneNumber: profile?.phone || "",
      headline: profile?.headline || "",
      personalWebsite: profile?.personal_website || "",
      linkedinUrl: profile?.linkedin_url || "",
      githubUrl: profile?.github_url || "",
    },
  });

  const onProfileSave = async (data: SettingsProfileFormValues) => {
    setSavingProfile(true);
    setProfileStatus(null);
    setProfileError(null);

    try {
      const res = await authorizedFetch<{ profile: DbUserProfile }>(
        "/api/profile",
        {
          method: "PATCH",
          body: JSON.stringify({
            fullName: data.fullName,
            country: data.country,
            city: data.city,
            phone: data.phoneNumber || null,
            ageRange: data.ageRange,
            headline: data.headline || null,
            personalWebsite: data.personalWebsite || null,
            linkedinUrl: data.linkedinUrl || null,
            githubUrl: data.githubUrl || null,
          }),
        }
      );

      setProfile(res.profile);
      setProfileStatus("Profile saved to database.");
      window.setTimeout(() => setProfileStatus(null), 3500);
    } catch (err) {
      if (err instanceof ApiError) {
        setProfileError(err.message);
      } else {
        setProfileError("Unexpected error saving profile.");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  // --- Notification form save ---
  const onNotifSave = async () => {
    setSavingNotifications(true);
    setNotifStatus(null);
    setNotifError(null);

    try {
      const parsed = settingsNotificationSchema.safeParse(notifications);
      if (!parsed.success) {
        setNotifError("Please fix the validation errors.");
        setSavingNotifications(false);
        return;
      }

      const result = await authorizedFetch<{ preferences: NotificationPreferences }>(
        "/api/notifications/preferences",
        {
          method: "PUT",
          body: JSON.stringify(parsed.data),
        }
      );

      setNotifications(result.preferences);
      setNotifStatus("Notification preferences saved.");
      window.setTimeout(() => setNotifStatus(null), 3500);
    } catch (err) {
      if (err instanceof ApiError) {
        setNotifError(err.message);
      } else {
        setNotifError("Unexpected error saving notification preferences.");
      }
    } finally {
      setSavingNotifications(false);
    }
  };

  // --- Account action handlers ---
  const handleAccountAction = async (action: AccountActionKey) => {
    setAccountAction(action);
    setActionLoading(true);
    setActionStatus(null);
    setActionError(null);

    try {
      switch (action) {
        case "password-reset": {
          const email = prompt("Enter your email address for password reset:");
          if (!email) {
            setActionLoading(false);
            return;
          }
          await sendPasswordReset(email);
          setActionStatus(`Password reset email sent to ${email}.`);
          window.setTimeout(() => setActionStatus(null), 5000);
          break;
        }
        case "resend-verification": {
          if (!user) throw new Error("User not found");
          await resendVerificationEmail(user);
          setActionStatus(`Verification email sent to ${user.email}.`);
          window.setTimeout(() => setActionStatus(null), 5000);
          break;
        }
        case "logout": {
          await logout();
          router.replace("/");
          break;
        }
      }
    } catch (err: any) {
      setActionError(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setActionLoading(false);
      setAccountAction(null);
    }
  };

  // --- If loading ---
  if (loadingProfile || loadingNotifications) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#7557E8]" />
          Loading settings...
        </div>
      </div>
    );
  }

  // --- Profile form ---
  const profileForm = (
    <form
      onSubmit={handleSubmit(onProfileSave)}
      className="space-y-6"
      noValidate
    >
      <Card>
        <CardHeader>
          <CardTitle>Account information</CardTitle>
          <CardDescription>
            Update your profile details and contact information.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="settings-fullName">Full name</Label>
              <Input
                id="settings-fullName"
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

            <div>
              <Label htmlFor="settings-ageRange">Age range</Label>
              <Select
                value={watch("ageRange")}
                onValueChange={(val) =>
                  setValue("ageRange", val as SettingsProfileFormValues["ageRange"], { shouldValidate: true })
                }
              >
                <SelectTrigger id="settings-ageRange">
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

            <div>
              <Label htmlFor="settings-country">Country</Label>
              <Select
                value={watch("country")}
                onValueChange={(val) =>
                  setValue("country", val as SettingsProfileFormValues["country"], { shouldValidate: true })
                }
              >
                <SelectTrigger id="settings-country">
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

            <div>
              <Label htmlFor="settings-city">City</Label>
              <Input
                id="settings-city"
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="settings-phone">Phone number</Label>
              <Input
                id="settings-phone"
                type="tel"
                placeholder="+44 20 7946 0958"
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

            <div>
              <Label htmlFor="settings-headline">Headline</Label>
              <Input
                id="settings-headline"
                placeholder="e.g. Product Manager | Data Analyst"
                {...register("headline")}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="settings-website">Personal website</Label>
              <Input
                id="settings-website"
                type="url"
                placeholder="https://example.com"
                {...register("personalWebsite")}
              />
            </div>

            <div>
              <Label htmlFor="settings-linkedin">LinkedIn URL</Label>
              <Input
                id="settings-linkedin"
                type="text"
                placeholder="https://linkedin.com/in/username"
                {...register("linkedinUrl")}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="settings-github">GitHub URL</Label>
            <Input
              id="settings-github"
              type="text"
              placeholder="https://github.com/username"
              {...register("githubUrl")}
            />
          </div>
        </CardContent>

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              reset();
              // reset form state
            }}
            disabled={savingProfile}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="violet"
            disabled={savingProfile}
          >
            {savingProfile ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </Card>
    </form>
  );

  // --- Notification preferences ---
  const notifForm = (
    <Card>
      <CardHeader>
        <CardTitle>Reminder preferences</CardTitle>
        <CardDescription>
          Choose which in-app application reminders you receive.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Follow-up reminders</CardTitle></CardHeader>
            <CardContent>
              <label className="flex items-start gap-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={notifications.followUpRemindersEnabled}
                  onChange={(event) =>
                    setNotifications((current) => ({ ...current, followUpRemindersEnabled: event.target.checked }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#7557E8] focus-ring-[#7557E8]"
                />
                <span>
                  <strong>Send in-app follow-up reminders</strong>
                  <span className="mt-1 block text-xs text-slate-500">
                    Overdue reminders remain active until the follow-up is completed or its date changes.
                  </span>
                </span>
              </label>
              <IntervalOptions
                values={notifications.followUpReminderDays}
                disabled={!notifications.followUpRemindersEnabled}
                onChange={(days) =>
                  setNotifications((current) => ({ ...current, followUpReminderDays: days }))
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Application deadlines</CardTitle></CardHeader>
            <CardContent>
              <label className="flex items-start gap-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={notifications.deadlineRemindersEnabled}
                  onChange={(event) =>
                    setNotifications((current) => ({ ...current, deadlineRemindersEnabled: event.target.checked }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#7557E8] focus-ring-[#7557E8]"
                />
                <span>
                  <strong>Send in-app deadline reminders</strong>
                  <span className="mt-1 block text-xs text-slate-500">
                    Expired deadlines and applications marked offered, rejected, or withdrawn are excluded.
                  </span>
                </span>
              </label>
              <IntervalOptions
                values={notifications.deadlineReminderDays}
                disabled={!notifications.deadlineRemindersEnabled}
                onChange={(days) =>
                  setNotifications((current) => ({ ...current, deadlineReminderDays: days }))
                }
              />
            </CardContent>
          </Card>

          <p className="text-xs text-slate-500">Email delivery is not enabled. These settings apply to in-app notifications only.</p>
        </div>
      </CardContent>
    </Card>
  );

  // --- Account controls ---
  const accountControls = (
    <Card>
      <CardHeader>
        <CardTitle>Account controls</CardTitle>
        <CardDescription>
          Manage your account security and authentication.
        </CardDescription>
      </CardHeader>

      {accountAction ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">{ACCOUNT_ACTIONS[accountAction].description}</p>

          {actionLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin" /> Processing...
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {accountAction === "password-reset" && (
                <Button
                  variant="outline"
                  onClick={() => handleAccountAction("password-reset")}
                  disabled={actionLoading}
                >
                  Send password reset email
                </Button>
              )}

              {accountAction === "resend-verification" && user && (
                <Button
                  variant="outline"
                  onClick={() => handleAccountAction("resend-verification")}
                  disabled={actionLoading}
                >
                  Resend verification email
                </Button>
              )}

              {accountAction === "logout" && (
                <Button
                  variant="destructive"
                  onClick={() => handleAccountAction("logout")}
                  disabled={actionLoading}
                >
                  Logout
                </Button>
              )}
            </div>
          )}

          {actionStatus && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {actionStatus}
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {actionError}
            </div>
          )}

          <button
            onClick={() => setAccountAction(null)}
            className="mt-3 w-full text-sm text-slate-500 hover:text-[#172554]"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <Button
            variant="outline"
            onClick={() => setAccountAction("password-reset")}
            className="w-full justify-center"
          >
            Send password reset email
          </Button>

          {user && (
            <>
              <Button
                variant="outline"
                onClick={() => setAccountAction("resend-verification")}
                className="w-full justify-center"
              >
                Resend verification email
              </Button>
              <Button
                variant="destructive"
                onClick={() => setAccountAction("logout")}
                className="w-full justify-center"
              >
                Logout
              </Button>
            </>
          )}

          {!user && (
            <p className="text-sm text-slate-500">You must be signed in to manage account controls.</p>
          )}
        </div>
      )}
    </Card>
  );

  return (
    <div className="space-y-6">
      {/* Profile section */}
      {profile ? (
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>{profileForm}</CardContent>
        </Card>
      ) : (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          Loading profile...
        </div>
      )}

      {/* Notification preferences section */}
      {isEmailVerified ? (
        <Card>
          <CardHeader>
            <CardTitle>Notification preferences</CardTitle>
          </CardHeader>
          <CardContent>{notifForm}</CardContent>
          <CardFooter>
            <Button
              variant="violet"
              onClick={onNotifSave}
              disabled={savingNotifications || loadingNotifications}
            >
              {savingNotifications ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save preferences
            </Button>
          </CardFooter>
          {notifError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {notifError}
            </div>
          )}
          {notifStatus && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {notifStatus}
            </div>
          )}
        </Card>
      ) : (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          Verify your email to access notification preferences.
        </div>
      )}

      {/* Account controls section */}
      <Card>{accountControls}</Card>
    </div>
  );
}

/** Interval options component reused from notification-preferences */
function IntervalOptions({
  values,
  disabled,
  onChange,
}: {
  values: number[];
  disabled: boolean;
  onChange: (days: number[]) => void;
}) {
  const intervalLabels: Record<number, string> = {
    0: "On the date",
    1: "1 day before",
    3: "3 days before",
    7: "7 days before",
    14: "14 days before",
    30: "30 days before",
  };

  return (
    <div className="mt-4 grid gap-2 sm:grid-cols-2">
      {ALLOWED_REMINDER_DAYS.map((day) => (
        <label key={day} className={`flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm ${disabled ? "opacity-50" : ""}`}>
          <input
            type="checkbox"
            checked={values.includes(day)}
            disabled={disabled}
            onChange={(event) => onChange(
              event.target.checked
                ? [...values, day].sort((a, b) => b - a)
                : values.filter((value) => value !== day)
            )}
            className="h-4 w-4 rounded border-slate-300 text-[#7557E8] focus-ring-[#7557E8]"
          />
          {intervalLabels[day]}
        </label>
      ))}
    </div>
  );
}

export type { SettingsProfileFormValues, SettingsNotificationFormValues };