// Test/preview-only stand-in for src/lib/firebase: a signed-in parent and the fake Firestore (no network).
export const db = { __path: '' };
export const auth = { get currentUser() { return globalThis.__FAKE_USER__ ?? { uid: 'dad', email: 'dad@example.com', displayName: 'أبو عبود', getIdToken: async () => 'x' }; }, onAuthStateChanged: () => () => {} };
export const googleProvider = {};
export const storage = {};
export const OperationType = { CREATE: 'create', UPDATE: 'update', DELETE: 'delete', LIST: 'list', GET: 'get', WRITE: 'write' };
export function handleFirestoreError(e) { throw e; }
export async function redeemVoucherTransaction() { throw new Error('preview'); }
export async function buyChildhoodSubscription() { throw new Error('preview'); }
export async function resetDailyMinutes() {}
export async function updateRemainingMinutes() {}
export async function testConnection() {}
