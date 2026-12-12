import { NextRequest, NextResponse } from "next/server";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isApplicationWriteRateLimited, readJsonBody, RequestBodyError } from "@/lib/application-tracker/request";
import { isApplicationMigrationMissing, verifyLinkedDocuments } from "@/lib/application-tracker/linked-documents";
import { toApplicationDatabaseFields } from "@/lib/application-tracker/mapping";
import { applicationListQuerySchema, createApplicationSchema } from "@/lib/validations/application";

const databaseFailure = (error: { code?: string } | null, action: string) => isApplicationMigrationMissing(error)
  ? NextResponse.json({ error: "Application Tracker migration is missing. Apply supabase/migrations/008_phase4_application_tracker.sql." }, { status: 503 })
  : NextResponse.json({ error: `Failed to ${action} application records.` }, { status: 500 });

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const params = request.nextUrl.searchParams;
    const parsed = applicationListQuerySchema.safeParse({
      q: params.get("q") || "",
      status: params.get("status") || undefined,
      employmentType: params.get("employmentType") || undefined,
      workArrangement: params.get("workArrangement") || undefined,
      sort: params.get("sort") || undefined,
      limit: params.get("limit") || undefined,
      offset: params.get("offset") || undefined,
    });
    if (!parsed.success) return NextResponse.json({ error: "Invalid application filters." }, { status: 400 });

    const queryText = parsed.data.q.replace(/[^\p{L}\p{N}\s'-]/gu, "").trim();
    const sortColumns = {
      created_at: "created_at",
      applied_at: "applied_at",
      next_follow_up_at: "next_follow_up_at",
      application_deadline: "application_deadline",
    } as const;
    const ascending = parsed.data.sort === "next_follow_up_at" || parsed.data.sort === "application_deadline";
    let query = getSupabaseAdmin().from("applications").select("*", { count: "exact" })
      .eq("user_id", verified.uid);
    if (parsed.data.status) query = query.eq("application_status", parsed.data.status);
    if (parsed.data.employmentType) query = query.eq("employment_type", parsed.data.employmentType);
    if (parsed.data.workArrangement) query = query.eq("work_arrangement", parsed.data.workArrangement);
    if (queryText) {
      query = query.or(`company_name.ilike.%${queryText}%,role_title.ilike.%${queryText}%`);
    }
    const { data, error, count } = await query
      .order(sortColumns[parsed.data.sort], { ascending, nullsFirst: false })
      .range(parsed.data.offset, parsed.data.offset + parsed.data.limit - 1);
    if (error) return databaseFailure(error, "load");
    const applications = data || [];
    return NextResponse.json({
      applications,
      total: count || 0,
      hasMore: parsed.data.offset + applications.length < (count || 0),
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error loading applications." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isApplicationWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const parsed = createApplicationSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });

    const supabase = getSupabaseAdmin();
    const linkedDocumentError = await verifyLinkedDocuments(
      supabase,
      verified.uid,
      parsed.data.linkedResumeId,
      parsed.data.linkedCoverLetterId
    );
    if (linkedDocumentError) {
      return NextResponse.json({ error: linkedDocumentError.message }, { status: linkedDocumentError.status });
    }

    const { data, error } = await supabase.from("applications").insert({
      ...toApplicationDatabaseFields(parsed.data),
      user_id: verified.uid,
    }).select("*").single();
    if (error) return databaseFailure(error, "create");
    return NextResponse.json({ application: data }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error creating application." }, { status: 500 });
  }
}
