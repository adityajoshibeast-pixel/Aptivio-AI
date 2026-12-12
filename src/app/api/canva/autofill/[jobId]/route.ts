import { NextRequest, NextResponse } from "next/server";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import { CanvaAuthError, CanvaConfigError } from "@/lib/canva/auth";
import { CanvaApiError, getAutofillJob } from "@/lib/canva/client";
import {
  CanvaStorageError,
  getCanvaDesignByJobId,
  saveCanvaDesign,
} from "@/lib/canva/store";
import { getValidCanvaAccessToken } from "@/lib/canva/token-manager";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { jobId } = await context.params;
    const record = await getCanvaDesignByJobId(verified.uid, jobId);
    if (!record) {
      return NextResponse.json(
        { error: "Canva Autofill job not found." },
        { status: 404 }
      );
    }

    const accessToken = await getValidCanvaAccessToken(verified.uid);
    const { job } = await getAutofillJob(accessToken, jobId);

    await saveCanvaDesign({
      firebaseUid: record.firebaseUid,
      resumeId: record.resumeId,
      brandTemplateId: record.brandTemplateId,
      brandTemplateTitle: record.brandTemplateTitle,
      jobId: record.jobId,
      status: job.status,
      designId: job.result?.design?.id ?? record.designId,
      editUrl: job.result?.design?.urls?.edit_url ?? record.editUrl,
      viewUrl: job.result?.design?.urls?.view_url ?? record.viewUrl,
      exportId: record.exportId,
      exportStatus: record.exportStatus,
      exportCompletedAt: record.exportCompletedAt,
      errorMessage: job.error?.message,
    });

    return NextResponse.json({
      job,
      designId: job.result?.design?.id ?? record.designId ?? null,
      editUrl: job.result?.design?.urls?.edit_url ?? record.editUrl ?? null,
      viewUrl: job.result?.design?.urls?.view_url ?? record.viewUrl ?? null,
    });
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
      { error: "Unable to retrieve Canva Autofill status." },
      { status: 500 }
    );
  }
}
