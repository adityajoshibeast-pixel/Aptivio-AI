import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import { getOwnedResume } from "@/lib/resume/ownership";
import { CanvaAuthError, CanvaConfigError } from "@/lib/canva/auth";
import { CanvaApiError, createPdfExportJob } from "@/lib/canva/client";
import {
  CanvaStorageError,
  getCanvaDesign,
  saveCanvaDesign,
} from "@/lib/canva/store";
import { getValidCanvaAccessToken } from "@/lib/canva/token-manager";

const requestSchema = z.object({
  resumeId: z.string().uuid("Invalid resume record ID."),
  designId: z.string().trim().min(1, "Canva design ID is required.").max(120),
});

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const body = await request.json().catch(() => null);
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation failed." },
        { status: 400 }
      );
    }

    const { resumeId, designId } = parsed.data;
    const { resume, error: lookupError } = await getOwnedResume(
      verified.uid,
      resumeId
    );
    if (lookupError) {
      return NextResponse.json(
        { error: "Failed to verify resume ownership." },
        { status: 500 }
      );
    }
    if (!resume) {
      return NextResponse.json(
        { error: "Resume not found." },
        { status: 404 }
      );
    }

    const record = await getCanvaDesign(verified.uid, resumeId);
    if (!record || record.designId !== designId) {
      return NextResponse.json(
        { error: "No matching Canva design found for this resume." },
        { status: 404 }
      );
    }

    const accessToken = await getValidCanvaAccessToken(verified.uid);
    const { job } = await createPdfExportJob(accessToken, designId);

    await saveCanvaDesign({
      firebaseUid: record.firebaseUid,
      resumeId: record.resumeId,
      brandTemplateId: record.brandTemplateId,
      brandTemplateTitle: record.brandTemplateTitle,
      jobId: record.jobId,
      status: record.status,
      designId: record.designId,
      editUrl: record.editUrl,
      viewUrl: record.viewUrl,
      exportId: job.id,
      exportStatus: job.status,
      exportCompletedAt:
        job.status === "success" ? new Date().toISOString() : undefined,
      errorMessage: job.error?.message,
    });

    return NextResponse.json({ job }, { status: 202 });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    if (error instanceof CanvaConfigError) {
      return NextResponse.json(
        { error: error.message, missingEnvVars: error.missingEnvVars },
        { status: 503 }
      );
    }
    if (error instanceof CanvaStorageError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    if (error instanceof CanvaAuthError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    if (error instanceof CanvaApiError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status >= 400 && error.status < 600 ? error.status : 502 }
      );
    }
    return NextResponse.json(
      { error: "Unable to create Canva PDF export job." },
      { status: 500 }
    );
  }
}
