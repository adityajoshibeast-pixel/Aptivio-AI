import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getOwnedCoverLetter } from "@/lib/cover-letter/ownership";
import { improveCoverLetterText } from "@/lib/cover-letter/ai";
import { improveCoverLetterSchema } from "@/lib/validations/cover-letter";
import { isCoverLetterAiRateLimited, readJsonBody, RequestBodyError } from "@/lib/cover-letter/request";

const idSchema = z.string().uuid("Invalid cover letter ID.");

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isCoverLetterAiRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many AI requests. Please wait a few minutes before trying again." }, { status: 429 });
    }
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid cover letter ID." }, { status: 400 });
    const { coverLetter, error } = await getOwnedCoverLetter(verified.uid, id);
    if (error) return NextResponse.json({ error: "Failed to load cover letter." }, { status: 500 });
    if (!coverLetter) return NextResponse.json({ error: "Cover letter not found." }, { status: 404 });
    const parsed = improveCoverLetterSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });

    const sectionText = parsed.data.section === "greeting"
      ? coverLetter.content.greeting
      : parsed.data.section === "closing"
        ? coverLetter.content.closing
        : coverLetter.content.paragraphs[parsed.data.paragraphIndex ?? 0];
    if (!parsed.data.selectedText && !sectionText) {
      return NextResponse.json({ error: "Select a non-empty paragraph to improve." }, { status: 400 });
    }
    const suggestion = await improveCoverLetterText(
      coverLetter,
      parsed.data.action,
      parsed.data.selectedText || sectionText
    );
    return NextResponse.json({ suggestion });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unable to improve this text safely. Your saved content has not changed." }, { status: 502 });
  }
}
