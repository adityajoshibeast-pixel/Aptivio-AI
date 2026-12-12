"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Camera,
  CheckCircle2,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { AGE_RANGES, COUNTRIES } from "@/lib/constants";
import { getInitials } from "@/lib/utils";
import {
  getFirebaseAuthErrorMessage,
  updateFirebaseDisplayName,
} from "@/lib/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import {
  profileSchema,
  type ProfileFormValues,
} from "@/lib/validations/profile";
import { useAuth } from "@/hooks/useAuth";
import type { AgeRange, DbUserProfile } from "@/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CareerInformationManager } from "@/components/profile/career-information-manager";

interface UserSkillSummary {
  id: string;
  display_name: string;
  category_name: string;
  proficiency_level: "Beginner" | "Intermediate" | "Advanced" | "Expert";
  skill_type: "Strength" | "Interested";
}

export function ProfileOverview() {
  const { user, isEmailVerified, refreshUser } = useAuth();
  const [dbProfile, setDbProfile] = useState<DbUserProfile | null>(null);
  const [userSkills, setUserSkills] = useState<UserSkillSummary[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingSkills, setLoadingSkills] = useState(true);
  const [skillsError, setSkillsError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [hasAvatar, setHasAvatar] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadProfile = useCallback(async () => {
    setLoadingProfile(true);
    setErrorMessage(null);
    try {
      const data = await authorizedFetch<{ profile: DbUserProfile }>(
        "/api/profile"
      );
      setDbProfile(data.profile);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : "Failed to load profile."
      );
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  const loadSkills = useCallback(async () => {
    setLoadingSkills(true);
    setSkillsError(null);
    try {
      const data = await authorizedFetch<{ skills: UserSkillSummary[] }>(
        "/api/user-skills"
      );
      setUserSkills(data.skills || []);
    } catch (err) {
      setSkillsError(
        err instanceof ApiError ? err.message : "Unable to load skills summary."
      );
    } finally {
      setLoadingSkills(false);
    }
  }, []);

  const loadAvatar = useCallback(async () => {
    try {
      const data = await authorizedFetch<{
        hasAvatar: boolean;
        avatarUrl: string | null;
      }>("/api/profile/avatar");
      setHasAvatar(Boolean(data.hasAvatar && data.avatarUrl));
      setAvatarUrl(data.avatarUrl);
      setAvatarImgFailed(false);
    } catch {
      setHasAvatar(false);
      setAvatarUrl(null);
    }
  }, []);

  useEffect(() => {
    loadProfile();
    loadSkills();
    loadAvatar();
  }, [loadProfile, loadSkills, loadAvatar]);

  const activeName =
    dbProfile?.full_name || user?.displayName || "Aptivio Member";
  const activeEmail = dbProfile?.email || user?.email || "";
  const activeAgeRange: AgeRange = dbProfile?.age_range || "18-24";
  const activeCountry = dbProfile?.country || "";
  const activeCity = dbProfile?.city || "";
  const activePhone = dbProfile?.phone || "";
  const activeHeadline = dbProfile?.headline || "";

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: activeName,
      email: activeEmail,
      ageRange: activeAgeRange,
      country: activeCountry,
      city: activeCity,
      phoneNumber: activePhone,
      headline: activeHeadline,
    },
  });

  useEffect(() => {
    reset({
      fullName: activeName,
      email: activeEmail,
      ageRange: activeAgeRange,
      country: activeCountry,
      city: activeCity,
      phoneNumber: activePhone,
      headline: activeHeadline,
    });
  }, [
    activeName,
    activeEmail,
    activeAgeRange,
    activeCountry,
    activeCity,
    activePhone,
    activeHeadline,
    reset,
  ]);

  const onSave = async (data: ProfileFormValues) => {
    setSavingProfile(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      if (user && data.fullName !== user.displayName) {
        await updateFirebaseDisplayName(user, data.fullName);
        await refreshUser();
      }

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
          }),
        }
      );

      setDbProfile(res.profile);
      setIsEditing(false);
      setStatusMessage("Profile saved to database.");
      window.setTimeout(() => setStatusMessage(null), 3500);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(getFirebaseAuthErrorMessage(err));
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePhotoClick = () => {
    setPhotoError(null);
    setPhotoNotice(null);
    fileInputRef.current?.click();
  };

  const handleAvatarFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setPhotoError(null);
    setPhotoNotice(null);

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoError("Please select a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Profile picture must be 5 MB or smaller.");
      return;
    }

    setAvatarBusy(true);
    try {
      const currentUser = getFirebaseAuth().currentUser;
      if (!currentUser) {
        throw new Error("Please sign in again to upload a profile picture.");
      }
      const token = await currentUser.getIdToken();
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/profile/avatar", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const payload = (await response.json().catch(() => ({}))) as {
        hasAvatar?: boolean;
        avatarUrl?: string | null;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || "Failed to upload profile picture.");
      }
      setHasAvatar(Boolean(payload.hasAvatar && payload.avatarUrl));
      setAvatarUrl(payload.avatarUrl ?? null);
      setAvatarImgFailed(false);
      setPhotoNotice("Profile picture updated.");
      window.setTimeout(() => setPhotoNotice(null), 3500);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "Failed to upload profile picture."
      );
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarBusy(true);
    setPhotoError(null);
    setPhotoNotice(null);
    try {
      await authorizedFetch<{ hasAvatar: boolean; avatarUrl: string | null }>(
        "/api/profile/avatar",
        { method: "DELETE" }
      );
      setHasAvatar(false);
      setAvatarUrl(null);
      setAvatarImgFailed(false);
      setPhotoNotice("Profile picture removed.");
      window.setTimeout(() => setPhotoNotice(null), 3500);
    } catch (err) {
      setPhotoError(
        err instanceof ApiError
          ? err.message
          : "Failed to remove profile picture."
      );
    } finally {
      setAvatarBusy(false);
    }
  };

  if (loadingProfile) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#7557E8]" />
        Loading your profile...
      </div>
    );
  }

  const strengthSkills = userSkills.filter((s) => s.skill_type === "Strength");
  const interestedSkills = userSkills.filter(
    (s) => s.skill_type === "Interested"
  );
  const locationText =
    activeCity || activeCountry
      ? `${activeCity}${activeCity && activeCountry ? ", " : ""}${activeCountry}`
      : "Not set";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#172554]">
              My Profile
            </h1>
            <Badge variant={isEmailVerified ? "success" : "demo"}>
              {isEmailVerified ? "Email Verified" : "Unverified Email"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Manage your account identity, career facts, and skills summary.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {!isEditing && (
            <Button
              variant="violet"
              size="sm"
              onClick={() => setIsEditing(true)}
              className="gap-1.5"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Profile
            </Button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMessage}
        </div>
      )}

      {/* Top Grid: Profile Overview + Account Information */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Profile Overview Card */}
        <Card className="overflow-hidden lg:col-span-4">
          <div className="h-20 bg-gradient-to-r from-[#172554] via-[#3730A3] to-[#7557E8]" />
          <CardContent className="flex flex-col items-center px-6 pb-6 pt-0 text-center">
            <div className="relative -mt-12">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#172554] text-2xl font-bold text-white shadow-soft ring-4 ring-white">
                {avatarUrl && !avatarImgFailed ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={avatarUrl}
                    alt={`${activeName} profile picture`}
                    onError={() => setAvatarImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  getInitials(activeName)
                )}
              </div>
              <button
                type="button"
                onClick={handlePhotoClick}
                disabled={avatarBusy}
                className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-[#172554] shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-50"
                aria-label={
                  hasAvatar ? "Replace profile picture" : "Upload profile picture"
                }
              >
                {avatarBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarFileChange}
                className="sr-only"
                aria-label="Choose profile picture file"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePhotoClick}
                disabled={avatarBusy}
                className="h-7 gap-1 px-2.5 text-[11px]"
              >
                {avatarBusy ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Upload className="h-3 w-3" />
                )}
                {hasAvatar ? "Replace" : "Upload photo"}
              </Button>
              {hasAvatar && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleRemoveAvatar()}
                  disabled={avatarBusy}
                  className="h-7 gap-1 px-2.5 text-[11px] text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </Button>
              )}
            </div>
            <p className="mt-1 text-[10px] text-slate-400">
              JPEG, PNG, or WebP · Max 5 MB
            </p>

            <h2 className="mt-4 break-words text-lg font-bold text-[#172554]">
              {activeName}
            </h2>
            <p className="mt-1 max-w-full break-words text-xs text-slate-500">
              {activeHeadline || "Aptivio AI Member"}
            </p>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Badge variant={isEmailVerified ? "success" : "demo"}>
                {isEmailVerified ? "Verified" : "Pending Verification"}
              </Badge>
              {dbProfile?.age_range && (
                <Badge variant="violet">Age {dbProfile.age_range}</Badge>
              )}
              {dbProfile?.age_range === "13-17" && (
                <Badge variant="demo">Student Safety Mode</Badge>
              )}
            </div>

            {photoError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {photoError}
              </p>
            )}

            {photoNotice && (
              <p
                role="status"
                className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
              >
                {photoNotice}
              </p>
            )}

            <div className="mt-6 w-full space-y-2.5 border-t border-slate-100 pt-5 text-left text-xs text-slate-600">
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="min-w-0 truncate">{activeEmail || "—"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="min-w-0 break-words">
                  {locationText === "Not set" ? "Location not set" : locationText}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="min-w-0 break-words">
                  {activePhone || "Not provided"}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <BadgeCheck className="h-4 w-4 shrink-0 text-[#7557E8]" />
                <span>Standard Member Account</span>
              </div>
            </div>

            {!isEditing && (
              <div className="mt-5 flex w-full gap-2 border-t border-slate-100 pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                  className="flex-1 gap-1.5"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Profile
                </Button>
                <Button variant="outline" size="sm" asChild className="flex-1">
                  <Link href="/settings">Settings</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Account Information / Edit Form */}
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>
              {isEditing ? "Edit Profile Details" : "Account Information"}
            </CardTitle>
            <CardDescription>
              {isEditing
                ? "Update your profile in PostgreSQL and sync your display name."
                : "Your verified account identity, location, and safety metadata."}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {isEditing ? (
              <form
                onSubmit={handleSubmit(onSave)}
                noValidate
                className="space-y-4"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="profile-fullName">Full name</Label>
                    <Input
                      id="profile-fullName"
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

                  <div className="space-y-1.5">
                    <Label htmlFor="profile-email">Email address</Label>
                    <Input
                      id="profile-email"
                      type="email"
                      disabled
                      {...register("email")}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-headline">
                    Career headline{" "}
                    <span className="font-normal text-slate-400">
                      (optional)
                    </span>
                  </Label>
                  <Input
                    id="profile-headline"
                    placeholder="e.g. Computer Science Student / Product Analyst"
                    {...register("headline")}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="profile-country">Country</Label>
                    <Select
                      value={watch("country")}
                      onValueChange={(val) =>
                        setValue("country", val, { shouldValidate: true })
                      }
                    >
                      <SelectTrigger id="profile-country">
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
                    <Label htmlFor="profile-city">City</Label>
                    <Input
                      id="profile-city"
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
                  <div className="space-y-1.5">
                    <Label htmlFor="profile-ageRange">Age range</Label>
                    <Select
                      value={watch("ageRange")}
                      onValueChange={(val) =>
                        setValue(
                          "ageRange",
                          val as ProfileFormValues["ageRange"],
                          { shouldValidate: true }
                        )
                      }
                    >
                      <SelectTrigger id="profile-ageRange">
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
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="profile-phone">
                      Phone number{" "}
                      <span className="font-normal text-slate-400">
                        (optional)
                      </span>
                    </Label>
                    <Input
                      id="profile-phone"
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
                </div>

                <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      reset();
                      setIsEditing(false);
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
              </form>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <User className="h-3.5 w-3.5 text-[#7557E8]" />
                    Full Name
                  </p>
                  <p className="mt-1.5 break-words text-sm font-semibold text-[#172554]">
                    {activeName}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Mail className="h-3.5 w-3.5 text-[#7557E8]" />
                    Email Address
                  </p>
                  <p className="mt-1.5 break-all text-sm font-semibold text-[#172554]">
                    {activeEmail || "Not provided"}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#38BDF8]" />
                    Age Range
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-[#172554]">
                    {dbProfile?.age_range || "Not set"}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Globe className="h-3.5 w-3.5 text-[#38BDF8]" />
                    Country &amp; City
                  </p>
                  <p className="mt-1.5 break-words text-sm font-semibold text-[#172554]">
                    {locationText}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    Phone Number (Optional)
                  </p>
                  <p className="mt-1.5 break-words text-sm font-semibold text-[#172554]">
                    {activePhone || "Not provided"}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <BadgeCheck className="h-3.5 w-3.5 text-emerald-500" />
                    Account Status
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-[#172554]">
                    {isEmailVerified
                      ? "Verified Account"
                      : "Email Verification Pending"}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Skills Summary Card */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#7557E8]" />
              Skills Summary
            </CardTitle>
            <CardDescription>
              Your saved strengths and skills you are actively building.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild className="shrink-0 gap-1.5">
            <Link href="/skills">
              Manage Skills
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {loadingSkills ? (
            <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#7557E8]" />
              Loading your saved skills...
            </div>
          ) : skillsError ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              {skillsError}
            </p>
          ) : userSkills.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-6 text-center">
              <p className="text-sm font-medium text-[#172554]">
                No skills added yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Add your strengths and learning goals in My Skills to power
                better opportunity matches.
              </p>
              <Button variant="violet" size="sm" asChild className="mt-4 gap-1.5">
                <Link href="/skills">
                  Go to My Skills
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Strengths
                  </h3>
                  <span className="text-xs font-medium text-slate-400">
                    {strengthSkills.length}
                  </span>
                </div>
                {strengthSkills.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No strength skills saved yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {strengthSkills.map((skill) => (
                      <span
                        key={skill.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-[#F4F1FE] px-3 py-1 text-xs font-medium text-[#4C3AA3]"
                      >
                        <span>{skill.display_name}</span>
                        <span className="text-[10px] font-normal text-[#7557E8]">
                          · {skill.proficiency_level}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Interested / Learning
                  </h3>
                  <span className="text-xs font-medium text-slate-400">
                    {interestedSkills.length}
                  </span>
                </div>
                {interestedSkills.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No learning-goal skills saved yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {interestedSkills.map((skill) => (
                      <span
                        key={skill.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-900"
                      >
                        <span>{skill.display_name}</span>
                        <span className="text-[10px] font-normal text-sky-600">
                          · {skill.proficiency_level}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Career Information Section (full width) */}
      <CareerInformationManager />
    </div>
  );
}
