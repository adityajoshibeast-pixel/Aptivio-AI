import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import {
  educationEntrySchema,
  experienceEntrySchema,
  projectEntrySchema,
  certificationEntrySchema,
  achievementEntrySchema,
  languageEntrySchema,
} from "@/lib/validations/profile";

const updateProfileBodySchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name must be under 80 characters."),
  country: z.string().trim().max(80).default(""),
  city: z.string().trim().max(80).default(""),
  phone: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine(
      (val) => !val || /^[+\d\s()-]{7,20}$/.test(val),
      "Please enter a valid phone number or leave it blank."
    ),
  ageRange: z
    .enum(["13-17", "18-24", "25-34", "35-44", "45-54", "55+"])
    .nullable()
    .optional(),
  headline: z.string().trim().max(120).nullable().optional(),
  personalWebsite: z.string().trim().max(500).nullable().optional(),
  linkedinUrl: z.string().trim().max(500).nullable().optional(),
  githubUrl: z.string().trim().max(500).nullable().optional(),
  education: z.array(educationEntrySchema).max(50).optional(),
  workExperience: z.array(experienceEntrySchema).max(50).optional(),
  projects: z.array(projectEntrySchema).max(50).optional(),
  certifications: z.array(certificationEntrySchema).max(50).optional(),
  achievements: z.array(achievementEntrySchema).max(50).optional(),
  languages: z.array(languageEntrySchema).max(50).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const supabase = getSupabaseAdmin();

    const { data: existing, error: fetchError } = await supabase
      .from("user_profiles")
      .select("*")
      .eq("firebase_uid", verified.uid)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Failed to load user profile." },
        { status: 500 }
      );
    }

    if (existing) {
      return NextResponse.json({ profile: existing });
    }

    // Initialize a baseline profile row from verified Firebase identity
    const fallbackName =
      verified.name?.trim() ||
      verified.email?.split("@")[0] ||
      "Aptivio Member";

    const { data: created, error: insertError } = await supabase
      .from("user_profiles")
      .insert({
        firebase_uid: verified.uid,
        full_name: fallbackName,
        email: verified.email || "",
        country: "",
        city: "",
      })
      .select("*")
      .single();

    if (insertError) {
      return NextResponse.json(
        { error: "Failed to initialize user profile." },
        { status: 500 }
      );
    }

    return NextResponse.json({ profile: created });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error loading profile." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const body = await request.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = updateProfileBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Validation failed.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const {
      fullName,
      country,
      city,
      phone,
      ageRange,
      headline,
      personalWebsite,
      linkedinUrl,
      githubUrl,
      education,
      workExperience,
      projects,
      certifications,
      achievements,
      languages,
    } = parsed.data;

    const updates: Record<string, unknown> = {
      firebase_uid: verified.uid,
      full_name: fullName,
      email: verified.email || "",
      country: country || "",
      city: city || "",
      phone: phone && phone.length > 0 ? phone : null,
      age_range: ageRange ?? null,
      headline: headline && headline.length > 0 ? headline : null,
      personal_website: personalWebsite && personalWebsite.length > 0 ? personalWebsite : null,
      linkedin_url: linkedinUrl && linkedinUrl.length > 0 ? linkedinUrl : null,
      github_url: githubUrl && githubUrl.length > 0 ? githubUrl : null,
    };
    if (education !== undefined) updates.education = education;
    if (workExperience !== undefined) updates.work_experience = workExperience;
    if (projects !== undefined) updates.projects = projects;
    if (certifications !== undefined) updates.certifications = certifications;
    if (achievements !== undefined) updates.achievements = achievements;
    if (languages !== undefined) updates.languages = languages;

    const { data, error } = await supabase
      .from("user_profiles")
      .upsert(updates, { onConflict: "firebase_uid" })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Failed to save profile." },
        { status: 500 }
      );
    }

    return NextResponse.json({ profile: data });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error saving profile." },
      { status: 500 }
    );
  }
}
