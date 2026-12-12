import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";

const uuidSchema = z.string().uuid();
const updateConversationSchema = z.object({
  title: z.string().trim().min(1).max(80),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid conversation ID." }, { status: 400 });
    }
    const body = await request.json().catch(() => null);
    const parsed = updateConversationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation failed." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchError } = await supabase
      .from("ai_conversations")
      .select("id")
      .eq("id", id)
      .eq("firebase_uid", verified.uid)
      .maybeSingle();
    if (fetchError) {
      return NextResponse.json({ error: "Failed to look up conversation." }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    const { data, error } = await supabase
      .from("ai_conversations")
      .update({ title: parsed.data.title })
      .eq("id", id)
      .eq("firebase_uid", verified.uid)
      .select("id, firebase_uid, title, created_at, updated_at")
      .single();
    if (error) {
      return NextResponse.json({ error: "Failed to rename conversation." }, { status: 500 });
    }
    return NextResponse.json({ conversation: data });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Unexpected error renaming conversation." },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
    const { data: existing, error: fetchError } = await supabase
      .from("ai_conversations")
      .select("id")
      .eq("id", id)
      .eq("firebase_uid", verified.uid)
      .maybeSingle();
    if (fetchError) {
      return NextResponse.json({ error: "Failed to look up conversation." }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    const { error } = await supabase
      .from("ai_conversations")
      .delete()
      .eq("id", id)
      .eq("firebase_uid", verified.uid);
    if (error) {
      return NextResponse.json({ error: "Failed to delete conversation." }, { status: 500 });
    }
    return NextResponse.json({ deletedId: id });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Unexpected error deleting conversation." },
      { status: 500 }
    );
  }
}
