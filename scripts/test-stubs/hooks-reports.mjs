// Test-only (test:sara-reports): real report components on a fake, in-memory Firestore and a fake signed-in parent.
const stub = name => new URL(`./${name}`, import.meta.url).href;
export async function resolve(specifier, context, next) {
  if (specifier === 'firebase/firestore' && !context.parentURL?.includes('fakeFirestore')) return { url: stub('fakeFirestore.mjs'), shortCircuit: true };
  if (/(^|\/)lib\/firebase(\.ts)?$/.test(specifier) || (/^\.\.?\/firebase(\.ts)?$/.test(specifier) && context.parentURL?.includes('/src/lib/'))) return { url: stub('fakeFirebase.mjs'), shortCircuit: true };
  if (specifier === 'tldraw') return { url: stub('tldraw.mjs'), shortCircuit: true };
  if (/(^|\/)Tutor3DAvatar(\.tsx)?$/.test(specifier)) return { url: stub('Tutor3DAvatar.mjs'), shortCircuit: true };
  if (specifier.endsWith('.css')) return { url: 'data:text/javascript,export default {}', shortCircuit: true };
  return next(specifier, context);
}
