import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let cachedKeys = [];
let cacheExpiresAt = 0;

const fetchFirebaseKeys = async (forceRefresh = false) => {
  if (!forceRefresh && cachedKeys.length && Date.now() < cacheExpiresAt) return cachedKeys;

  const response = await fetch(FIREBASE_JWKS_URL, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('Could not load Firebase signing keys.');
  const body = await response.json();
  if (!Array.isArray(body.keys)) throw new Error('Firebase signing keys response was invalid.');

  cachedKeys = body.keys;
  const maxAge = Number(response.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] || 3600);
  cacheExpiresAt = Date.now() + Math.min(Math.max(maxAge, 60), 86400) * 1000;
  return cachedKeys;
};

/** Verify Firebase's RS256 ID token signature, issuer, audience, expiry, and verified email. */
export const verifyFirebaseIdToken = async (token, { loadKeys = fetchFirebaseKeys } = {}) => {
  if (typeof token !== 'string' || !token.trim()) throw new Error('Firebase ID token is required.');
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new Error('FIREBASE_PROJECT_ID is not configured.');

  const decoded = jwt.decode(token, { complete: true });
  const kid = decoded?.header?.kid;
  if (!kid || decoded.header.alg !== 'RS256')
    throw new Error('Firebase ID token header is invalid.');

  let keys = await loadKeys();
  let signingKey = keys.find((key) => key.kid === kid);
  if (!signingKey) {
    keys = await loadKeys(true);
    signingKey = keys.find((key) => key.kid === kid);
  }
  if (!signingKey) throw new Error('Firebase ID token signing key was not found.');

  const publicKey = crypto.createPublicKey({ key: signingKey, format: 'jwk' });
  const claims = jwt.verify(token, publicKey, {
    algorithms: ['RS256'],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  });
  if (!claims.sub || claims.email_verified !== true || !claims.email) {
    throw new Error('A verified Firebase account is required.');
  }
  return {
    uid: claims.sub,
    email: claims.email.toLowerCase(),
    name: claims.name || claims.email.split('@')[0],
  };
};
