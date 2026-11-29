// Test/preview-only in-memory Firestore (read paths used by «تقارير سارة»). Seed: globalThis.__FAKE_FS__ = { 'users/k1': {...}, 'users/k1/saraLevelTests/a': {...} }.
// Real exports pass through; the read/write helpers below shadow them.
export * from '@firebase/firestore';
const store = () => (globalThis.__FAKE_FS__ ||= {});
export const writes = (globalThis.__FAKE_FS_WRITES__ ||= []);
const join = parts => parts.filter(p => typeof p === 'string' && p).join('/');
export function doc(base, ...segs) { const path = join([base && base.__path, ...segs]); return { __path: path, path, id: path.split('/').pop(), type: 'document' }; }
export function collection(base, ...segs) { const path = join([base && base.__path, ...segs]); return { __path: path, path, id: path.split('/').pop(), type: 'collection' }; }
export const where = (field, op, value) => ({ k: 'where', field, op, value });
export const orderBy = (field, dir = 'asc') => ({ k: 'orderBy', field, dir });
export const limit = n => ({ k: 'limit', n });
export const startAfter = v => ({ k: 'startAfter', v });
export const query = (ref, ...cs) => ({ ...ref, cs: [...(ref.cs || []), ...cs] });
const snap = (path, data) => ({ id: path.split('/').pop(), ref: { path, id: path.split('/').pop() }, exists: () => data !== undefined, data: () => (data === undefined ? undefined : JSON.parse(JSON.stringify(data))), get: f => data?.[f] });
export async function getDoc(ref) { return snap(ref.__path, store()[ref.__path]); }
export const getDocFromServer = getDoc;
export async function getDocs(q) {
  const base = q.__path, depth = base.split('/').length + 1;
  let rows = Object.entries(store()).filter(([p]) => p.startsWith(base + '/') && p.split('/').length === depth).map(([p, d]) => ({ p, d }));
  for (const c of q.cs || []) {
    if (c.k === 'where') rows = rows.filter(({ d }) => c.op === '==' ? d[c.field] === c.value : c.op === 'array-contains' ? Array.isArray(d[c.field]) && d[c.field].includes(c.value) : true);
    if (c.k === 'orderBy') rows.sort((a, b) => (a.d[c.field] > b.d[c.field] ? 1 : -1) * (c.dir === 'desc' ? -1 : 1));
    if (c.k === 'limit') rows = rows.slice(0, c.n);
  }
  const docs = rows.map(({ p, d }) => snap(p, d));
  return { docs, size: docs.length, empty: !docs.length, forEach: f => docs.forEach(f) };
}
export function onSnapshot(ref, next) { const isDoc = ref.type === 'document'; Promise.resolve(isDoc ? getDoc(ref) : getDocs(ref)).then(s => next(s)); return () => {}; }
export async function setDoc(ref, data) { writes.push(['set', ref.__path, data]); }
export async function updateDoc(ref, data) { writes.push(['update', ref.__path, data]); }
export async function addDoc(ref, data) { writes.push(['add', ref.__path, data]); return { id: 'new', path: ref.__path + '/new' }; }
export async function deleteDoc(ref) { writes.push(['delete', ref.__path]); }
export const serverTimestamp = () => ({ __ts: true });
