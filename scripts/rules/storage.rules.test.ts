// @ts-nocheck — needs the Storage emulator (Java) and @firebase/rules-unit-testing (see the CI "rules" job).
// L7 (review 2026-12-14): uploaded lesson videos (videos/{uid}/…) are readable only by the uploader or an admin.
// Shared library playback uses the tokenised download URL stored in Firestore videos/{id}.directUrl, which does not go
// through these rules, so tightening read does not break the video library.
//   npm run test:rules
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { ref, uploadString, getMetadata } from 'firebase/storage';

let env;
const host = (process.env.FIREBASE_STORAGE_EMULATOR_HOST || '127.0.0.1:9199').split(':');
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-storage', storage: { rules: readFileSync('storage.rules', 'utf8'), host: host[0], port: Number(host[1]) } }); });
after(async () => { await env?.cleanup(); });
const st = (uid, email) => (uid ? env.authenticatedContext(uid, email ? { email } : {}).storage() : env.unauthenticatedContext().storage());

test('owner uploads and reads own video; another signed-in user and guests cannot read it; admin can', async () => {
  await env.clearStorage();
  const path = 'videos/kid/1_clip.mp4';
  await assertSucceeds(uploadString(ref(st('kid'), path), 'abc', 'raw', { contentType: 'video/mp4' }));
  await assertSucceeds(getMetadata(ref(st('kid'), path)));
  await assertFails(getMetadata(ref(st('other'), path)), 'other signed-in user');
  await assertFails(getMetadata(ref(st(null), path)), 'guest');
  await assertSucceeds(getMetadata(ref(st('boss', 'basim5252@gmail.com'), path)), 'admin');
  await assertFails(uploadString(ref(st('other'), 'videos/kid/2_x.mp4'), 'abc', 'raw', { contentType: 'video/mp4' }), 'cannot write into someone else');
  await assertFails(uploadString(ref(st('kid'), 'videos/kid/3_x.txt'), 'abc', 'raw', { contentType: 'text/plain' }), 'video types only');
});
