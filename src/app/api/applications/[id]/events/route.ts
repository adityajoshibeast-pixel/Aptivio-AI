import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getOwnedApplication } from "@/lib/application-tracker/ownership";
import { isApplicationWriteRateLimited, readJsonBody, RequestBodyError } from "@/lib/application-tracker/request";
import { isApplicationMigrationMissing } from "@/lib/application-tracker/linked-documents";
import { createApplicationEventSchema } from "@/lib/validations/application";

const idSchema = z.string().uuid();

function databaseFailure(error: { code?: string } | null, action: string) {
  return isApplicationMigrationMissing(error)
    ? NextResponse.json({ error: "Application Tracker migration is missing. Apply supabase/migrations/008_phase4_application_tracker.sql." }, { status: 503 })
    : NextResponse.json({ error: `Failed to ${action} application activity.` }, { status: 500 });
}

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid application ID." }, { status: 400 });
    const { application, error: ownershipError } = await getOwnedApplication(verified.uid, id);
    if (ownershipError) return databaseFailure(ownershipError, "load");
    if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });

    const { data, error } = await getSupabaseAdmin().from("application_events")
      .select("*")
      .eq("application_id", id)
      .eq("user_id", verified.uid)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) return databaseFailure(error, "load");
    return NextResponse.json({ events: data || [] });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error loading application activity." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isApplicationWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid application ID." }, { status: 400 });
    const { application, error: ownershipError } = await getOwnedApplication(verified.uid, id);
    if (ownershipError) return databaseFailure(ownershipError, "verify");
    if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });

    const parsed = createApplicationEventSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    if (parsed.data.eventType === "follow_up_completed" && !application.next_follow_up_at) {
      return NextResponse.json({ error: "There is no scheduled follow-up to complete." }, { status: 409 });
    }

    const { data, error } = await getSupabaseAdmin().from("application_events").insert({
      application_id: id,
      user_id: verified.uid,
      event_type: parsed.data.eventType,
      description: parsed.data.description,
    }).select("*").single();
    if (error?.code === "P0001" && parsed.data.eventType === "follow_up_completed") {
      return NextResponse.json({ error: "There is no scheduled follow-up to complete." }, { status: 409 });
    }
    if (error) return databaseFailure(error, "record");
    return NextResponse.json({ event: data }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error recording application activity." }, { status: 500 });
  }
}
