// Preview only: stand-in for src/lib/firebase.ts (no real project, no sign-in, no network).
export const db: any = {};
export const auth: any = { currentUser: { uid: 'kid', displayName: 'عبود', getIdToken: async () => '' }, authStateReady: async () => {}, onAuthStateChanged: () => () => {} };
export const storage: any = {};
export const googleProvider = { setCustomParameters: () => {} };
export enum OperationType { CREATE = 'create', UPDATE = 'update', DELETE = 'delete', LIST = 'list', GET = 'get', WRITE = 'write' }
export async function redeemVoucherTransaction() { throw new Error('preview: unused'); }
export async function buyChildhoodSubscription() { throw new Error('preview: unused'); }
export async function resetDailyMinutes() {}
export async function updateRemainingMinutes() {}
export function handleFirestoreError() {}
export async function testConnection() {}
