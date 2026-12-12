import { NextRequest, NextResponse } from "next/server";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { generateResumeSchema } from "@/lib/validations/resume";
import { generateResumeWithAi } from "@/lib/resume/ai";

const buckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(uid: string): boolean {
  const now = Date.now();
  const current = buckets.get(uid);
  if (!current || current.resetAt <= now) {
    buckets.set(uid, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return false;
  }
  if (current.count >= 10) return true;
  current.count += 1;
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many resume generation requests. Please wait a few minutes." }, { status: 429 });
    }
    const body = await request.json().catch(() => null);
    const parsed = generateResumeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    }
    const generated = await generateResumeWithAi(
      verified.uid,
      parsed.data.targetRole,
      parsed.data.templateId,
      parsed.data.additionalInstructions
    );
    return NextResponse.json(generated);
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unable to generate resume content safely." }, { status: 502 });
  }
}
