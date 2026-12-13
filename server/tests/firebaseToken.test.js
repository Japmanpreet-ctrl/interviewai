import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { verifyFirebaseIdToken } from '../services/firebaseToken.service.js';

const projectId = 'test-project';
const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = {
  ...keys.publicKey.export({ format: 'jwk' }),
  kid: 'test-kid',
  alg: 'RS256',
  use: 'sig',
};
const makeToken = (emailVerified = true) =>
  jwt.sign(
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'firebase-user',
      email: 'candidate@example.com',
      email_verified: emailVerified,
    },
    keys.privateKey,
    { algorithm: 'RS256', keyid: jwk.kid, expiresIn: '1h' },
  );

test('verifies Firebase ID token signature, project audience, and verified email', async () => {
  process.env.FIREBASE_PROJECT_ID = projectId;
  const identity = await verifyFirebaseIdToken(makeToken(), { loadKeys: async () => [jwk] });
  assert.deepEqual(identity, {
    uid: 'firebase-user',
    email: 'candidate@example.com',
    name: 'candidate',
  });
});

test('rejects unverified email claims and signatures from other keys', async () => {
  process.env.FIREBASE_PROJECT_ID = projectId;
  await assert.rejects(
    verifyFirebaseIdToken(makeToken(false), { loadKeys: async () => [jwk] }),
    /verified Firebase account/,
  );
  await assert.rejects(
    verifyFirebaseIdToken(makeToken(), { loadKeys: async () => [{ ...jwk, kid: 'wrong-kid' }] }),
    /signing key/,
  );
});
