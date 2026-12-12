import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";

const uuidSchema = z.string().uuid();

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid conversation ID." }, { status: 400 });
    }
    const supabase = getSupabaseAdmin();
    const { data: conversation, error: conversationError } = await supabase
      .from("ai_conversations")
      .select("id")
      .eq("id", id)
      .eq("firebase_uid", verified.uid)
      .maybeSingle();
    if (conversationError) {
      if (conversationError.code === "PGRST205") {
        return NextResponse.json(
          {
            error:
              "Phase 3 database migration is missing. Apply 003_phase3_assistant.sql in Supabase.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json({ error: "Failed to look up conversation." }, { status: 500 });
    }
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    const limit = Math.min(
      Math.max(Number(request.nextUrl.searchParams.get("limit") || 100), 1),
      200
    );
    const before = request.nextUrl.searchParams.get("before");
    let messageQuery = supabase
      .from("ai_messages")
      .select("id, conversation_id, firebase_uid, role, content, status, created_at, model_name, token_usage")
      .eq("conversation_id", id)
      .eq("firebase_uid", verified.uid)
      .order("created_at", { ascending: true })
      .limit(limit);
    if (before) {
      messageQuery = messageQuery.lt("created_at", before);
    }
    const { data, error } = await messageQuery;
    if (error) {
      if (error.code === "PGRST205") {
        return NextResponse.json(
          {
            error:
              "Phase 3 database migration is missing. Apply 003_phase3_assistant.sql in Supabase.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json({ error: "Failed to load messages." }, { status: 500 });
    }
    return NextResponse.json({ messages: data || [] });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Unexpected error loading messages." },
      { status: 500 }
    );
  }
}
