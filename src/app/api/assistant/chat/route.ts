import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import { CAREER_ASSISTANT_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { buildCareerContext } from "@/lib/ai/context-builder";
import { getAiProvider } from "@/lib/ai/client";
import { getAuthenticatedUserContext } from "@/lib/assistant/get-user-context";
import type { AiChatMessage } from "@/lib/ai/provider";

const chatSchema = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  retry: z.boolean().optional(),
  message: z
    .string()
    .trim()
    .min(1, "Please enter a message.")
    .max(4000, "Messages must be under 4000 characters."),
});

const requestBuckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(uid: string): boolean {
  const now = Date.now();
  const current = requestBuckets.get(uid);
  if (!current || current.resetAt <= now) {
    requestBuckets.set(uid, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return false;
  }
  if (current.count >= 20) return true;
  current.count += 1;
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isRateLimited(verified.uid)) {
      return NextResponse.json(
        { error: "Too many assistant requests. Please wait a few minutes." },
        { status: 429 }
      );
    }
    const body = await request.json().catch(() => null);
    const parsed = chatSchema.safeParse(body);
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

    let conversationId = parsed.data.conversationId || null;

    if (conversationId) {
      const { data: existing, error: fetchError } = await supabase
        .from("ai_conversations")
        .select("id, title")
        .eq("id", conversationId)
        .eq("firebase_uid", verified.uid)
        .maybeSingle();
      if (fetchError) {
        return NextResponse.json(
          { error: "Failed to verify the conversation." },
          { status: 500 }
        );
      }
      if (!existing) {
        return NextResponse.json(
          { error: "Conversation not found." },
          { status: 404 }
        );
      }

      if (!existing.title || existing.title === "New career conversation") {
        const title = createConversationTitle(parsed.data.message);
        await supabase
          .from("ai_conversations")
          .update({ title })
          .eq("id", conversationId)
          .eq("firebase_uid", verified.uid);
      }
    } else {
      const { data: created, error: createError } = await supabase
        .from("ai_conversations")
        .insert({
          firebase_uid: verified.uid,
          title: createConversationTitle(parsed.data.message),
        })
        .select("id")
        .single();
      if (createError) {
        if (createError.code === "PGRST205") {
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
      conversationId = created.id;
    }

    if (!parsed.data.retry) {
      const { error: messageInsertError } = await supabase
        .from("ai_messages")
        .insert({
          conversation_id: conversationId,
          firebase_uid: verified.uid,
          role: "user",
          content: parsed.data.message,
          status: "completed",
        });
      if (messageInsertError) {
        return NextResponse.json(
          { error: "Failed to save the message." },
          { status: 500 }
        );
      }
    }

    const [userContext, historyResult] = await Promise.all([
      getAuthenticatedUserContext(verified.uid),
      supabase
        .from("ai_messages")
        .select("role, content")
        .eq("conversation_id", conversationId)
        .eq("firebase_uid", verified.uid)
        .order("created_at", { ascending: true })
        .limit(30),
    ]);

    if (historyResult.error) {
      return NextResponse.json(
        { error: "Failed to prepare personalized career context." },
        { status: 500 }
      );
    }

    const conversationHistory: AiChatMessage[] =
      (historyResult.data || []).map((row) => ({
        role: row.role === "assistant" ? "assistant" : "user",
        content: row.content,
      }));

    const messages: AiChatMessage[] = [
      { role: "system", content: CAREER_ASSISTANT_SYSTEM_PROMPT },
      {
        role: "system",
        content: buildCareerContext(
          userContext.profile,
          userContext.skills
        ),
      },
      ...conversationHistory.slice(-20),
    ];

    const modelName = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
    const provider = getAiProvider();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    let upstream: ReadableStream<Uint8Array>;
    try {
      upstream = await provider.stream(messages, controller.signal);
    } catch (error) {
      clearTimeout(timeout);
      await supabase
        .from("ai_messages")
        .insert({
          conversation_id: conversationId,
          firebase_uid: verified.uid,
          role: "assistant",
          content: "Response failed.",
          model_name: modelName,
          status: "failed",
        });
      const message =
        error instanceof Error
          ? error.message
          : "The AI service is currently unavailable.";
      return NextResponse.json({ error: message }, { status: 502 });
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const supabaseForStream = supabase;
    const streamConversationId = conversationId;

    const stream = new ReadableStream<Uint8Array>({
      async start(streamController) {
        const reader = upstream.getReader();
        let buffer = "";
        let assistantText = "";
        let assistantMessageId: string | null = null;

        const { data: streamingMessage } = await supabaseForStream
          .from("ai_messages")
          .insert({
            conversation_id: streamConversationId,
            firebase_uid: verified.uid,
            role: "assistant",
            content: " ",
            model_name: modelName,
            status: "streaming",
          })
          .select("id")
          .single();
        assistantMessageId = streamingMessage?.id || null;

        streamController.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "meta",
              conversationId: streamConversationId,
            })}\n\n`
          )
        );

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const events = buffer.split(/\r?\n\r?\n/);
            buffer = events.pop() || "";

            for (const event of events) {
              const lines = event.split(/\r?\n/);
              for (const line of lines) {
                if (!line.startsWith("data:")) continue;
                const data = line.slice(5).trim();
                if (!data || data === "[DONE]") continue;
                try {
                  const payload = JSON.parse(data) as {
                    choices?: Array<{
                      delta?: { content?: string };
                    }>;
                  };
                  const content =
                    payload.choices?.[0]?.delta?.content || "";
                  if (content) {
                    assistantText += content;
                    streamController.enqueue(
                      encoder.encode(
                        `data: ${JSON.stringify({
                          type: "delta",
                          content,
                        })}\n\n`
                      )
                    );
                  }
                } catch {
                  // Ignore malformed provider events and continue streaming.
                }
              }
            }
          }

          if (buffer.trim()) {
            const data = buffer
              .split(/\r?\n/)
              .find((line) => line.startsWith("data:"))
              ?.slice(5)
              .trim();
            if (data && data !== "[DONE]") {
              try {
                const payload = JSON.parse(data) as {
                  choices?: Array<{ delta?: { content?: string } }>;
                };
                const content = payload.choices?.[0]?.delta?.content || "";
                if (content) {
                  assistantText += content;
                  streamController.enqueue(
                    encoder.encode(
                      `data: ${JSON.stringify({
                        type: "delta",
                        content,
                      })}\n\n`
                    )
                  );
                }
              } catch {
                // Ignore malformed provider events.
              }
            }
          }

          if (assistantText.trim()) {
            if (assistantMessageId) {
              await supabaseForStream
                .from("ai_messages")
                .update({
                  content: assistantText.trim().slice(0, 20000),
                  status: "completed",
                })
                .eq("id", assistantMessageId)
                .eq("firebase_uid", verified.uid)
                .eq("conversation_id", streamConversationId);
            }
            await supabaseForStream
              .from("ai_conversations")
              .update({ updated_at: new Date().toISOString() })
              .eq("id", streamConversationId)
              .eq("firebase_uid", verified.uid);
          }

          streamController.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: "done" })}\n\n`
            )
          );
        } catch {
          streamController.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "error",
                message: "The AI response was interrupted.",
              })}\n\n`
            )
          );
          if (assistantMessageId) {
            await supabaseForStream
              .from("ai_messages")
              .update({
                content: "Response interrupted.",
                status: "failed",
              })
              .eq("id", assistantMessageId)
              .eq("firebase_uid", verified.uid)
              .eq("conversation_id", streamConversationId);
          }
        } finally {
          clearTimeout(timeout);
          streamController.close();
        }
      },
    });

    const responseConversationId = conversationId || "";
    return new NextResponse(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Conversation-Id": responseConversationId,
      },
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Unexpected error starting the assistant." },
      { status: 500 }
    );
  }
}

function createConversationTitle(message: string): string {
  const cleaned = message
    .replace(/[\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "New career conversation";
  return cleaned.length <= 52 ? cleaned : `${cleaned.slice(0, 49).trim()}...`;
}

