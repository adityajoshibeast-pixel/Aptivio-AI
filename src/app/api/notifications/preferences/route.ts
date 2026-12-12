import { NextRequest, NextResponse } from "next/server";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  toNotificationPreferences,
  toNotificationPreferencesDatabaseFields,
} from "@/lib/notifications/preferences";
import { isNotificationWriteRateLimited, notificationDatabaseFailure } from "@/lib/notifications/request";
import { RequestBodyError, readJsonBody } from "@/lib/application-tracker/request";
import { updateNotificationPreferencesSchema } from "@/lib/validations/notification";

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { data, error } = await getSupabaseAdmin().from("notification_preferences")
      .select("follow_up_reminders_enabled,follow_up_reminder_days,deadline_reminders_enabled,deadline_reminder_days")
      .eq("user_id", verified.uid)
      .maybeSingle();
    if (error) return notificationDatabaseFailure(error);
    return NextResponse.json({
      preferences: data ? toNotificationPreferences(data) : DEFAULT_NOTIFICATION_PREFERENCES,
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error loading notification preferences." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isNotificationWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const parsed = updateNotificationPreferencesSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin().from("notification_preferences")
      .upsert({
        user_id: verified.uid,
        ...toNotificationPreferencesDatabaseFields(parsed.data),
      }, { onConflict: "user_id" })
      .select("follow_up_reminders_enabled,follow_up_reminder_days,deadline_reminders_enabled,deadline_reminder_days")
      .single();
    if (error) return notificationDatabaseFailure(error);
    return NextResponse.json({ preferences: toNotificationPreferences(data) });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof RequestBodyError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error saving notification preferences." }, { status: 500 });
  }
}
