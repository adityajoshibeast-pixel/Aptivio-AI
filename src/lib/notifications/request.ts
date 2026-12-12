import { NextResponse } from "next/server";
import { isApplicationWriteRateLimited } from "@/lib/application-tracker/request";

export function isNotificationWriteRateLimited(firebaseUid: string): boolean {
  return isApplicationWriteRateLimited(`notifications:${firebaseUid}`);
}

export function notificationDatabaseFailure(error: { code?: string } | null) {
  if (error?.code === "PGRST205" || error?.code === "42P01") {
    return NextResponse.json(
      { error: "Notifications migration is missing. Apply supabase/migrations/009_phase4_notifications.sql." },
      { status: 503 }
    );
  }
  return NextResponse.json({ error: "Could not complete the notification request." }, { status: 500 });
}
