// Party photos in IndexedDB (localStorage is too small for full-size pictures).
const db = () => new Promise((res, rej) => { const r = indexedDB.open('mo-evidence', 1); r.onupgradeneeded = () => r.result.createObjectStore('p', { autoIncrement: true }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const run = async (mode, f) => { const d = await db(); return new Promise((res, rej) => { const q = f(d.transaction('p', mode).objectStore('p')); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
export const addEvidence = e => run('readwrite', s => s.add(e));
export const listEvidence = () => run('readonly', s => s.getAll()).catch(() => []);
export const clearEvidence = () => run('readwrite', s => s.clear());
