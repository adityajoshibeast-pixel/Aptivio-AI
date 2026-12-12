import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getOwnedCoverLetter } from "@/lib/cover-letter/ownership";
import { renderCoverLetterPdf } from "@/lib/cover-letter/pdf";

const idSchema = z.string().uuid();

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid cover letter ID." }, { status: 400 });
    const { coverLetter, error } = await getOwnedCoverLetter(verified.uid, id);
    if (error) return NextResponse.json({ error: "Failed to load cover letter." }, { status: 500 });
    if (!coverLetter) return NextResponse.json({ error: "Cover letter not found." }, { status: 404 });
    const pdf = await renderCoverLetterPdf(coverLetter);
    const filename = coverLetter.title.replace(/[^a-z0-9-_ ]/gi, "").trim().replace(/\s+/g, "-").toLowerCase() || "cover-letter";
    return new NextResponse(new Uint8Array(pdf) as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Failed to export cover letter." }, { status: 500 });
  }
}
