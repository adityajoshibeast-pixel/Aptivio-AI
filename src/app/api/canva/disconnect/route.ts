import { NextRequest, NextResponse } from "next/server";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import {
  decryptToken,
  getCanvaConfig,
  getCanvaConfigStatus,
  revokeCanvaToken,
} from "@/lib/canva/auth";
import {
  CanvaStorageError,
  deleteCanvaConnection,
  getCanvaConnection,
} from "@/lib/canva/store";

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const conn = await getCanvaConnection(verified.uid);

    if (conn && getCanvaConfigStatus().configured) {
      try {
        const config = getCanvaConfig();
        const tokenToRevoke = conn.encryptedRefreshToken
          ? decryptToken(conn.encryptedRefreshToken, config.encryptionKey)
          : decryptToken(conn.encryptedAccessToken, config.encryptionKey);
        if (tokenToRevoke) {
          await revokeCanvaToken({ config, token: tokenToRevoke });
        }
      } catch {
        // Always disconnect locally even if remote revocation fails or token already expired
      }
    }

    await deleteCanvaConnection(verified.uid);
    return NextResponse.json({ disconnected: true });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    if (error instanceof CanvaStorageError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unable to disconnect Canva account." },
      { status: 500 }
    );
  }
}
