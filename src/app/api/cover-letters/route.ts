import { NextRequest, NextResponse } from "next/server";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { createCoverLetterSchema } from "@/lib/validations/cover-letter";
import { isCoverLetterWriteRateLimited, RequestBodyError, readJsonBody } from "@/lib/cover-letter/request";
import { coverLetterStatusSchema } from "@/lib/validations/cover-letter";
import { z } from "zod";

function missingMigration(error: { code?: string } | null) {
  return error?.code === "PGRST205" || error?.code === "42P01";
}

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const params = request.nextUrl.searchParams;
    const status = params.get("status");
    const from = params.get("from");
    const to = params.get("to");
    const rawQuery = params.get("q") || "";
    const queryText = rawQuery.replace(/[^\p{L}\p{N}\s-]/gu, "").trim().slice(0, 100);
    const limit = Number(params.get("limit") || "50");
    const offset = Number(params.get("offset") || "0");
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || offset > 10000) {
      return NextResponse.json({ error: "Invalid cover letter pagination." }, { status: 400 });
    }
    if (status && !coverLetterStatusSchema.safeParse(status).success) {
      return NextResponse.json({ error: "Invalid cover letter status." }, { status: 400 });
    }
    const dateSchema = z.string().date();
    if ((from && !dateSchema.safeParse(from).success) || (to && !dateSchema.safeParse(to).success)) {
      return NextResponse.json({ error: "Dates must use YYYY-MM-DD format." }, { status: 400 });
    }
    let query = getSupabaseAdmin()
      .from("cover_letters")
      .select("*")
      .eq("firebase_uid", verified.uid)
      .order("updated_at", { ascending: false });
    if (status) query = query.eq("status", status);
    if (queryText) {
      const like = `%${queryText}%`;
      query = query.or(`title.ilike.${like},company_name.ilike.${like},job_title.ilike.${like}`);
    }
    if (from) query = query.gte("created_at", `${from}T00:00:00.000Z`);
    if (to) {
      const until = new Date(`${to}T00:00:00.000Z`);
      until.setUTCDate(until.getUTCDate() + 1);
      query = query.lt("created_at", until.toISOString());
    }
    const { data, error } = await query.range(offset, offset + limit - 1);
    if (error) {
      if (missingMigration(error)) {
        return NextResponse.json({ error: "Cover Letter Studio database migration is missing. Apply supabase/migrations/006_phase4_cover_letter_studio.sql." }, { status: 503 });
      }
      return NextResponse.json({ error: "Failed to load cover letters." }, { status: 500 });
    }
    return NextResponse.json({ coverLetters: data || [], hasMore: (data || []).length === limit });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error loading cover letters." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isCoverLetterWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const body = await readJsonBody(request);
    const parsed = createCoverLetterSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });

    const supabase = getSupabaseAdmin();
    if (parsed.data.resumeId) {
      const { data: resume, error: resumeError } = await supabase
        .from("resumes").select("id").eq("id", parsed.data.resumeId).eq("firebase_uid", verified.uid).maybeSingle();
      if (resumeError) return NextResponse.json({ error: "Failed to verify selected resume." }, { status: 500 });
      if (!resume) return NextResponse.json({ error: "Selected resume not found." }, { status: 404 });
    }
    const fallbackName = verified.name?.trim() || verified.email?.split("@")[0] || "Aptivio Member";
    const fallbackEmail = verified.email?.trim() || `${verified.uid}@firebase.local`;
    const { error: profileError } = await supabase.from("user_profiles").upsert({
      firebase_uid: verified.uid,
      full_name: fallbackName,
      email: fallbackEmail,
      country: "",
      city: "",
    }, { onConflict: "firebase_uid", ignoreDuplicates: true });
    if (profileError) return NextResponse.json({ error: "Failed to prepare profile records." }, { status: 500 });

    const { data, error } = await supabase.from("cover_letters").insert({
      firebase_uid: verified.uid,
      title: parsed.data.title,
      company_name: parsed.data.companyName || null,
      job_title: parsed.data.jobTitle || null,
      job_description: parsed.data.jobDescription || null,
      resume_id: parsed.data.resumeId || null,
      tone: parsed.data.tone,
      content: parsed.data.content,
      status: parsed.data.status,
    }).select("*").single();
    if (error) {
      if (missingMigration(error)) return NextResponse.json({ error: "Cover Letter Studio database migration is missing. Apply supabase/migrations/006_phase4_cover_letter_studio.sql." }, { status: 503 });
      return NextResponse.json({ error: "Failed to create cover letter." }, { status: 500 });
    }
    return NextResponse.json({ coverLetter: data }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error creating cover letter." }, { status: 500 });
  }
}
