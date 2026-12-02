// Share concurrent verified reads, never caller cancellation or mutable JSON objects.
const canonical = value => JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);

const cancelled = signal => {
  if (signal?.aborted) throw new DOMException('Inspection cancelled', 'AbortError');
};

export function createInspectionJSONCache(fetchJSON, {maximumEntries = 32} = {}) {
  if (typeof fetchJSON !== 'function' || !Number.isSafeInteger(maximumEntries) || maximumEntries < 1 || maximumEntries > 128)
    throw Error('A bounded verified inspection transport is required.');
  const pending = new Map();
  return async (path, options = {}) => {
    const {signal, ...pins} = options;
    cancelled(signal);
    // Only closed scalar request options are shared. Unknown richer options retain
    // their original transport behavior rather than losing a request constraint.
    const scalar = Object.values(pins).every(value => value === undefined || value === null ||
      typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number' && Number.isFinite(value));
    if (typeof path !== 'string' || !scalar) return fetchJSON(path, options);
    const request = {...pins}, key = canonical([path, request]);
    let shared = pending.get(key);
    if (!shared) {
      shared = Promise.resolve().then(() => fetchJSON(path, request));
      pending.set(key, shared);
      const clear = () => { if (pending.get(key) === shared) pending.delete(key); };
      shared.then(clear, clear);
      while (pending.size > maximumEntries) pending.delete(pending.keys().next().value);
    }
    if (!signal) return structuredClone(await shared);
    return new Promise((resolve, reject) => {
      const abort = () => { clean(); reject(new DOMException('Inspection cancelled', 'AbortError')); };
      const clean = () => signal.removeEventListener('abort', abort);
      signal.addEventListener('abort', abort, {once: true});
      shared.then(value => {
        clean();
        try { cancelled(signal); resolve(structuredClone(value)); } catch (error) { reject(error); }
      }, error => { clean(); reject(error); });
      if (signal.aborted) abort();
    });
  };
}
