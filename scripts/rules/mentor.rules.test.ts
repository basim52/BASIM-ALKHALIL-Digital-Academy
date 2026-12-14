// @ts-nocheck — not part of `npm test`/tsc: needs the Firestore emulator (Java) and @firebase/rules-unit-testing.
// Rules-emulator test for «المرشد» (mentor/{uid}/…). Nothing is deployed.
// Run (from the repo root):
//   npm i --no-save --legacy-peer-deps @firebase/rules-unit-testing
//   firebase emulators:exec --only firestore --project demo-mentor "npx tsx --test scripts/rules/mentor.rules.test.ts"
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, limit, addDoc } from 'firebase/firestore';

let env;
const host = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085').split(':');
const db = uid => env.authenticatedContext(uid).firestore();
const goal = (by = 'dad') => ({ weekId: '2026-11-29', goals: [{ id: 'g1', trackId: 'tutor-noura', teacherAr: 'نورة', trackAr: 'أخطاء', target: 3, baseline: 2 }], setBy: by, updatedAt: Date.now() });

before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-mentor', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: host[0], port: Number(host[1]) } }); });
after(async () => { await env?.cleanup(); });
const seed = async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const f = c.firestore();
    await setDoc(doc(f, 'users/kid'), { role: 'student', parentIds: ['dad'] });
    await setDoc(doc(f, 'users/other'), { role: 'student', parentIds: ['otherdad'] });
    await setDoc(doc(f, 'users/dad'), { role: 'parent', linkedStudentIds: ['kid'] });
    await setDoc(doc(f, 'mentor/kid'), { stars: 5, level: 0 });
    await setDoc(doc(f, 'mentor/kid/homework/2026-11-29'), { status: 'open', tasks: [] });
    await setDoc(doc(f, 'mentor/kid/private/2026-11-29'), { tasks: [{ correctIndex: 1 }] });
    await setDoc(doc(f, 'mentor/kid/chat/m1'), { from: 'child', text: 'hi', createdAt: 1 });
    await setDoc(doc(f, 'mentor/kid/alerts/a1'), { excerpt: 'x', createdAt: 1 });
    await setDoc(doc(f, 'mentor/other'), { stars: 1 });
  });
};

test('student reads own mentor docs but can NOT write stars / grades / homework / chat', async () => {
  await seed(); const k = db('kid');
  await assertSucceeds(getDoc(doc(k, 'mentor/kid')));
  await assertSucceeds(getDoc(doc(k, 'mentor/kid/homework/2026-11-29')));
  await assertSucceeds(getDocs(query(collection(k, 'mentor/kid/chat'), limit(20))));
  await assertFails(updateDoc(doc(k, 'mentor/kid'), { stars: 9999 }));
  await assertFails(setDoc(doc(k, 'mentor/kid'), { stars: 9999 }));
  await assertFails(setDoc(doc(k, 'mentor/kid/homework/2026-11-29'), { status: 'graded', result: { stars: 9 } }));
  await assertFails(addDoc(collection(k, 'mentor/kid/chat'), { from: 'mentor', text: 'fake' }));
  await assertFails(getDoc(doc(k, 'mentor/kid/private/2026-11-29')), 'answer key never readable');
  await assertFails(getDocs(collection(k, 'mentor/kid/alerts')), 'alerts are for the parent');
});

test('student can NOT read another student; no cross-user listing', async () => {
  await seed(); const k = db('kid');
  await assertFails(getDoc(doc(k, 'mentor/other')));
  await assertFails(getDocs(collection(k, 'mentor')));
  await assertFails(getDocs(query(collection(k, 'mentor/other/chat'), limit(5))));
});

test('linked parent reads child data (incl. chat + alerts) but cannot write stars; stranger denied', async () => {
  await seed(); const d = db('dad');
  await assertSucceeds(getDoc(doc(d, 'mentor/kid')));
  await assertSucceeds(getDocs(query(collection(d, 'mentor/kid/chat'), limit(20))));
  await assertSucceeds(getDocs(query(collection(d, 'mentor/kid/alerts'), limit(10))));
  await assertFails(updateDoc(doc(d, 'mentor/kid'), { stars: 1 }));
  await assertFails(getDoc(doc(d, 'mentor/kid/private/2026-11-29')));
  await assertFails(getDoc(doc(db('otherdad'), 'mentor/kid')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'mentor/kid')));
});

test('weekly goals: only a linked parent writes (exact fields, own uid as setBy); child read-only', async () => {
  await seed();
  await assertSucceeds(setDoc(doc(db('dad'), 'mentor/kid/goals/2026-11-29'), goal()));
  await assertSucceeds(getDoc(doc(db('kid'), 'mentor/kid/goals/2026-11-29')));
  await assertFails(setDoc(doc(db('kid'), 'mentor/kid/goals/2026-11-29'), goal('kid')));
  await assertFails(setDoc(doc(db('otherdad'), 'mentor/kid/goals/2026-11-29'), goal('otherdad')));
  await assertFails(setDoc(doc(db('dad'), 'mentor/kid/goals/2026-11-29'), goal('someoneelse')));
  await assertFails(setDoc(doc(db('dad'), 'mentor/kid/goals/2026-11-29'), { ...goal(), stars: 50 }));
  await assertFails(setDoc(doc(db('dad'), 'mentor/kid/goals/bad-week'), { ...goal(), weekId: 'bad-week' }));
  await assertFails(setDoc(doc(db('dad'), 'mentor/kid/goals/2026-12-06'), goal()), 'weekId must match doc id');
  await assertSucceeds(deleteDoc(doc(db('dad'), 'mentor/kid/goals/2026-11-29')));
});

test('L1 (review 2026-12-14): chat/alerts list queries need limit <= 50; a query without limit is refused', async () => {
  await seed(); const k = db('kid'); const d = db('dad');
  await assertFails(getDocs(collection(k, 'mentor/kid/chat')), 'no limit → refused');
  await assertFails(getDocs(query(collection(k, 'mentor/kid/chat'), limit(51))), 'limit > 50 → refused');
  await assertSucceeds(getDocs(query(collection(k, 'mentor/kid/chat'), limit(50))));
  await assertSucceeds(getDoc(doc(k, 'mentor/kid/chat/m1')), 'single message get still works');
  await assertFails(getDocs(collection(d, 'mentor/kid/alerts')), 'parent alerts without limit → refused');
  await assertSucceeds(getDocs(query(collection(d, 'mentor/kid/alerts'), limit(10))));
  await assertSucceeds(getDoc(doc(d, 'mentor/kid/alerts/a1')));
  await assertFails(getDoc(doc(k, 'mentor/kid/alerts/a1')), 'child still cannot read alerts');
});

test('M3 (review 2026-12-14): saraStats lives on mentor/{uid}: child + parent read, nobody writes from the client', async () => {
  await seed();
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'mentor/kid'), { stars: 5, saraStats: { watched: 3 } }); });
  await assertSucceeds(getDoc(doc(db('kid'), 'mentor/kid')));
  await assertSucceeds(getDoc(doc(db('dad'), 'mentor/kid')));
  await assertFails(updateDoc(doc(db('kid'), 'mentor/kid'), { saraStats: { watched: 999 } }));
  await assertFails(getDoc(doc(db('otherdad'), 'mentor/kid')));
});
