import {
  CanvaAuthError,
  decryptToken,
  encryptToken,
  getCanvaConfig,
  isTokenExpired,
  refreshAccessToken,
} from "./auth";
import {
  deleteCanvaConnection,
  getCanvaConnection,
  saveCanvaConnection,
} from "./store";

const globalRefreshMap = globalThis as typeof globalThis & {
  __aptivioCanvaRefreshInFlight?: Map<string, Promise<string>>;
};

function getRefreshMap(): Map<string, Promise<string>> {
  if (!globalRefreshMap.__aptivioCanvaRefreshInFlight) {
    globalRefreshMap.__aptivioCanvaRefreshInFlight = new Map();
  }
  return globalRefreshMap.__aptivioCanvaRefreshInFlight;
}

/**
 * Returns a valid decrypted Canva access token for the authenticated Aptivio user.
 * - Coalesces concurrent refresh calls per firebaseUid so the same refresh token
 *   is never submitted twice in parallel (Canva strictly rotates refresh tokens).
 * - Persists rotated refresh tokens immediately using optimistic token_version locking.
 * - Removes local connection on revoked/invalid_grant refresh failure.
 */
export async function getValidCanvaAccessToken(
  firebaseUid: string
): Promise<string> {
  const config = getCanvaConfig();
  const conn = await getCanvaConnection(firebaseUid);
  if (!conn) {
    throw new CanvaAuthError(
      "Canva account is not connected. Click Connect Canva to authorize access.",
      401,
      "canva_not_connected"
    );
  }

  if (!isTokenExpired(conn.expiresAt)) {
    return decryptToken(conn.encryptedAccessToken, config.encryptionKey);
  }

  const refreshMap = getRefreshMap();
  const existing = refreshMap.get(firebaseUid);
  if (existing) {
    return existing;
  }

  const refreshPromise = (async () => {
    try {
      // Re-read in case another serverless instance just rotated the token
      const latest = await getCanvaConnection(firebaseUid);
      if (!latest) {
        throw new CanvaAuthError(
          "Canva account is not connected. Please reconnect.",
          401,
          "canva_not_connected"
        );
      }
      if (!isTokenExpired(latest.expiresAt)) {
        return decryptToken(latest.encryptedAccessToken, config.encryptionKey);
      }

      if (!latest.encryptedRefreshToken) {
        await deleteCanvaConnection(firebaseUid);
        throw new CanvaAuthError(
          "Canva session has expired. Please reconnect your Canva account.",
          401,
          "canva_token_expired"
        );
      }

      const refreshToken = decryptToken(
        latest.encryptedRefreshToken,
        config.encryptionKey
      );

      let rotated;
      try {
        rotated = await refreshAccessToken({ config, refreshToken });
      } catch (err) {
        // Canva invalidates the entire token family on invalid_grant / revoked tokens
        await deleteCanvaConnection(firebaseUid);
        throw err;
      }

      const saved = await saveCanvaConnection({
        firebaseUid,
        encryptedAccessToken: encryptToken(
          rotated.accessToken,
          config.encryptionKey
        ),
        encryptedRefreshToken: encryptToken(
          rotated.refreshToken,
          config.encryptionKey
        ),
        expiresAt: rotated.expiresAt,
        scope: rotated.scope ?? latest.scope,
        expectedPreviousVersion: latest.tokenVersion,
      });

      return decryptToken(saved.encryptedAccessToken, config.encryptionKey);
    } finally {
      refreshMap.delete(firebaseUid);
    }
  })();

  refreshMap.set(firebaseUid, refreshPromise);
  return refreshPromise;
}
