import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";

const createConversationSchema = z.object({
  title: z.string().trim().max(80).nullable().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const limit = Math.min(
      Math.max(Number(request.nextUrl.searchParams.get("limit") || 30), 1),
      50
    );
    const before = request.nextUrl.searchParams.get("before");
    const supabase = getSupabaseAdmin();
    let conversationQuery = supabase
      .from("ai_conversations")
      .select("id, firebase_uid, title, created_at, updated_at")
      .eq("firebase_uid", verified.uid)
      .order("updated_at", { ascending: false })
      .limit(limit);
    if (before) {
      conversationQuery = conversationQuery.lt("updated_at", before);
    }
    const { data, error } = await conversationQuery;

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
      return NextResponse.json(
        { error: "Failed to load conversation history." },
        { status: 500 }
      );
    }
    return NextResponse.json({ conversations: data || [] });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Unexpected error loading conversations." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const body = await request.json().catch(() => null);
    const parsed = createConversationSchema.safeParse(body ?? {});
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation failed." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { error: profileError } = await supabase
      .from("user_profiles")
      .upsert(
        {
          firebase_uid: verified.uid,
          full_name:
            verified.name?.trim() ||
            verified.email?.split("@")[0] ||
            "Aptivio Member",
          email: verified.email || "",
        },
        { onConflict: "firebase_uid", ignoreDuplicates: true }
      );
    if (profileError) {
      return NextResponse.json(
        { error: "Failed to prepare the assistant workspace." },
        { status: 500 }
      );
    }

    const { data, error } = await supabase
      .from("ai_conversations")
      .insert({
        firebase_uid: verified.uid,
        title: parsed.data.title || "New career conversation",
      })
      .select("id, firebase_uid, title, created_at, updated_at")
      .single();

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
      return NextResponse.json(
        { error: "Failed to create a conversation." },
        { status: 500 }
      );
    }
    return NextResponse.json({ conversation: data }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Unexpected error creating a conversation." },
      { status: 500 }
    );
  }
}
