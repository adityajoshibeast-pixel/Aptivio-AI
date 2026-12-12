import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isNotificationWriteRateLimited, notificationDatabaseFailure } from "@/lib/notifications/request";
import { RequestBodyError, readJsonBody } from "@/lib/application-tracker/request";
import { updateNotificationReadSchema } from "@/lib/validations/notification";

const idSchema = z.string().uuid();

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isNotificationWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid notification ID." }, { status: 400 });
    }
    const parsed = updateNotificationReadSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin().from("notifications")
      .update({ read_at: parsed.data.read ? new Date().toISOString() : null })
      .eq("id", id)
      .eq("user_id", verified.uid)
      .select("id,read_at")
      .maybeSingle();
    if (error) return notificationDatabaseFailure(error);
    if (!data) return NextResponse.json({ error: "Notification not found." }, { status: 404 });
    return NextResponse.json({ notification: data });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof RequestBodyError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error updating notification." }, { status: 500 });
  }
}
