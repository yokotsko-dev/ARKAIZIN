import { createPublicKey, createVerify } from 'node:crypto';

let cachedKeys = null;
let cachedUntil = 0;

function decodePart(part) {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
}

async function googleKeys() {
  if (cachedKeys && Date.now() < cachedUntil) return cachedKeys;
  const response = await fetch('https://www.googleapis.com/oauth2/v3/certs');
  if (!response.ok) throw new Error('Google signing keys are temporarily unavailable');
  const data = await response.json();
  cachedKeys = new Map((data.keys ?? []).filter(k => k.kid && k.kty === 'RSA').map(k => [k.kid, k]));
  const maxAge = Number(response.headers.get('cache-control')?.match(/max-age=(\d+)/i)?.[1] ?? 3600);
  cachedUntil = Date.now() + Math.min(Math.max(maxAge, 60), 86400) * 1000;
  return cachedKeys;
}

// Verifies Google's signed ID token locally. Only verified claims leave this module.
export async function verifyGoogleIdToken(token, clientId, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!clientId) throw new Error('Google Sign-In is not configured on the server');
  if (typeof token !== 'string' || token.length > 12000) throw new Error('Invalid Google credential');
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid Google credential');
  const [encodedHeader, encodedPayload, signature] = parts;
  const header = decodePart(encodedHeader);
  const claims = decodePart(encodedPayload);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Unsupported Google credential');
  const key = (await googleKeys()).get(header.kid);
  if (!key) {
    cachedUntil = 0;
    const refreshed = await googleKeys();
    if (!refreshed.has(header.kid)) throw new Error('Unrecognized Google signing key');
  }
  const signingKey = (await googleKeys()).get(header.kid);
  const verifier = createVerify('RSA-SHA256');
  verifier.update(`${encodedHeader}.${encodedPayload}`);
  verifier.end();
  if (!verifier.verify(createPublicKey({ key: signingKey, format: 'jwk' }), Buffer.from(signature, 'base64url'))) {
    throw new Error('Google credential signature is invalid');
  }
  const issuerOk = claims.iss === 'accounts.google.com' || claims.iss === 'https://accounts.google.com';
  if (!issuerOk || claims.aud !== clientId) throw new Error('Google credential issuer or audience is invalid');
  if (!Number.isFinite(claims.exp) || claims.exp <= nowSeconds) throw new Error('Google credential has expired');
  if (Number.isFinite(claims.iat) && claims.iat > nowSeconds + 300) throw new Error('Google credential issue time is invalid');
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255) throw new Error('Google account identifier is missing');
  if (claims.email_verified !== true && claims.email_verified !== 'true') throw new Error('Google email is not verified');
  if (typeof claims.email !== 'string' || !claims.email.includes('@')) throw new Error('Google email is missing');
  return {
    sub: claims.sub,
    email: claims.email,
    name: typeof claims.name === 'string' && claims.name.trim() ? claims.name : claims.email,
    picture: typeof claims.picture === 'string' ? claims.picture : null,
  };
}
