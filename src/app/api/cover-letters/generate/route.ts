import { NextRequest, NextResponse } from "next/server";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { generateCoverLetterSchema } from "@/lib/validations/cover-letter";
import { generateCoverLetter } from "@/lib/cover-letter/ai";
import { isCoverLetterAiRateLimited, readJsonBody, RequestBodyError } from "@/lib/cover-letter/request";

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isCoverLetterAiRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many AI requests. Please wait a few minutes before trying again." }, { status: 429 });
    }
    const parsed = generateCoverLetterSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    const generated = await generateCoverLetter(verified.uid, parsed.data);
    return NextResponse.json(generated);
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "The selected resume is unavailable.") {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json({ error: "Unable to generate a cover letter. Please review your information and try again." }, { status: 502 });
  }
}
