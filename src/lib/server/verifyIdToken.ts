// Verifies a Firebase Auth ID token (server only), so API routes can require a signed-in user.
import { createRemoteJWKSet, decodeJwt, jwtVerify } from 'jose';

const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'indianvotes-app';
const USE_EMULATOR = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === 'true';
const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

/** Returns the user's uid, or null when the token is missing or invalid. */
export async function verifyIdToken(authorization: string | undefined): Promise<string | null> {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return null;
  try {
    if (USE_EMULATOR) {
      // The Auth emulator issues unsigned tokens; accept them only in emulator mode.
      const claims = decodeJwt(token);
      return typeof claims.sub === 'string' ? claims.sub : null;
    }
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${PROJECT_ID}`,
      audience: PROJECT_ID,
    });
    return typeof payload.sub === 'string' && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}
