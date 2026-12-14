import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { verifyGoogleIdToken } from '../server/google-auth.js';

function makeToken(privateKey, claims, kid = 'test-google-key') {
  const enc = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = enc({ alg: 'RS256', kid, typ: 'JWT' });
  const payload = enc(claims);
  const input = `${header}.${payload}`;
  return `${input}.${sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url')}`;
}

test('Google ID token verification checks signature, issuer, audience, expiry and verified email', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = publicKey.export({ format: 'jwk' });
  Object.assign(jwk, { kid: 'test-google-key', alg: 'RS256', use: 'sig' });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }), {
    status: 200,
    headers: { 'content-type': 'application/json', 'cache-control': 'max-age=60' },
  });
  const now = 1_800_000_000;
  const claims = {
    iss: 'https://accounts.google.com', aud: 'three-gates-client',
    exp: now + 600, iat: now, sub: 'google-sub-123',
    email: 'player@example.com', email_verified: true, name: 'Player',
  };
  try {
    const identity = await verifyGoogleIdToken(makeToken(privateKey, claims), 'three-gates-client', now);
    assert.equal(identity.sub, claims.sub);
    assert.equal(identity.email, claims.email);
    assert.equal(identity.name, claims.name);
    await assert.rejects(verifyGoogleIdToken(makeToken(privateKey, claims), 'another-client', now), /audience/);
    await assert.rejects(verifyGoogleIdToken(makeToken(privateKey, { ...claims, exp: now - 1 }), 'three-gates-client', now), /expired/);
    await assert.rejects(verifyGoogleIdToken(makeToken(privateKey, { ...claims, email_verified: false }), 'three-gates-client', now), /not verified/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
