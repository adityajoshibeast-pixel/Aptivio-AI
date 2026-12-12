import { NextRequest, NextResponse } from "next/server";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import { CanvaAuthError, CanvaConfigError } from "@/lib/canva/auth";
import {
  CanvaApiError,
  downloadExportedPdf,
  getExportJob,
} from "@/lib/canva/client";
import {
  CanvaStorageError,
  getCanvaDesignByExportId,
  saveCanvaDesign,
} from "@/lib/canva/store";
import { getValidCanvaAccessToken } from "@/lib/canva/token-manager";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ exportId: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { exportId } = await context.params;
    const record = await getCanvaDesignByExportId(verified.uid, exportId);
    if (!record) {
      return NextResponse.json(
        { error: "Canva export job not found." },
        { status: 404 }
      );
    }

    const accessToken = await getValidCanvaAccessToken(verified.uid);
    const { job } = await getExportJob(accessToken, exportId);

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
      exportId: record.exportId,
      exportStatus: job.status,
      exportCompletedAt:
        job.status === "success"
          ? record.exportCompletedAt ?? new Date().toISOString()
          : record.exportCompletedAt,
      errorMessage: job.error?.message,
    });

    const download = request.nextUrl.searchParams.get("download") === "1";
    if (download) {
      if (job.status !== "success" || !job.urls?.length) {
        return NextResponse.json(
          { error: "Export PDF is not ready yet." },
          { status: 409 }
        );
      }
      const pdfBuffer = await downloadExportedPdf(job.urls[0]);
      return new NextResponse(new Uint8Array(pdfBuffer) as unknown as BodyInit, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="canva-resume.pdf"',
          "Cache-Control": "private, no-store",
        },
      });
    }

    return NextResponse.json({
      job,
      hasDownloadUrl: Boolean(job.urls?.length),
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
        {
          error: error.message,
          code: error.code,
          isExpired: Boolean(error.isExpired),
        },
        { status: error.status >= 400 && error.status < 600 ? error.status : 502 }
      );
    }
    return NextResponse.json(
      { error: "Unable to retrieve Canva export status." },
      { status: 500 }
    );
  }
}
