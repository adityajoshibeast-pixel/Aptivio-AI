import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getOwnedApplication } from "@/lib/application-tracker/ownership";
import { isApplicationWriteRateLimited, readJsonBody, RequestBodyError } from "@/lib/application-tracker/request";
import { isApplicationMigrationMissing, verifyLinkedDocuments } from "@/lib/application-tracker/linked-documents";
import { toApplicationDatabaseFields } from "@/lib/application-tracker/mapping";
import { updateApplicationSchema } from "@/lib/validations/application";

const idSchema = z.string().uuid();

function databaseFailure(error: { code?: string } | null, action: string) {
  return isApplicationMigrationMissing(error)
    ? NextResponse.json({ error: "Application Tracker migration is missing. Apply supabase/migrations/008_phase4_application_tracker.sql." }, { status: 503 })
    : NextResponse.json({ error: `Failed to ${action} application.` }, { status: 500 });
}

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid application ID." }, { status: 400 });
    const { application, error } = await getOwnedApplication(verified.uid, id);
    if (error) return databaseFailure(error, "load");
    if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    return NextResponse.json({ application });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error loading application." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isApplicationWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid application ID." }, { status: 400 });
    const { application, error: lookupError } = await getOwnedApplication(verified.uid, id);
    if (lookupError) return databaseFailure(lookupError, "verify");
    if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });

    const parsed = updateApplicationSchema.safeParse(await readJsonBody(request));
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

    const { data, error } = await supabase.from("applications")
      .update(toApplicationDatabaseFields(parsed.data))
      .eq("id", id)
      .eq("user_id", verified.uid)
      .select("*")
      .maybeSingle();
    if (error) return databaseFailure(error, "update");
    if (!data) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    return NextResponse.json({ application: data });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error updating application." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isApplicationWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid application ID." }, { status: 400 });
    const { data, error } = await getSupabaseAdmin().from("applications")
      .delete()
      .eq("id", id)
      .eq("user_id", verified.uid)
      .select("id")
      .maybeSingle();
    if (error) return databaseFailure(error, "delete");
    if (!data) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    return NextResponse.json({ deletedId: data.id });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error deleting application." }, { status: 500 });
  }
}
