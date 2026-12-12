import { NextRequest, NextResponse } from "next/server";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isNotificationWriteRateLimited, notificationDatabaseFailure } from "@/lib/notifications/request";

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isNotificationWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const { error } = await getSupabaseAdmin().from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", verified.uid)
      .is("read_at", null);
    if (error) return notificationDatabaseFailure(error);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error marking notifications as read." }, { status: 500 });
  }
}
