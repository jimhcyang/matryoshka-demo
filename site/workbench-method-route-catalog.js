// Exact static method dispatch only. Native route/guide authorities stay unchanged.
const SHA = /^[a-f0-9]{64}$/;
const sameKeys = (value, keys) => value && !Array.isArray(value) &&
  JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...keys].sort());
const check = (value, message) => {if (!value) throw Error('Method route root: ' + message);};
const manifest = ref => sameKeys(ref, ['path', 'bytes', 'sha256']) && SHA.test(ref.sha256) &&
  Number.isSafeInteger(ref.bytes) && ref.bytes > 0 && ref.bytes <= 1048576 &&
  ref.path === 'data/graph-route-catalog-v1/manifests/' + ref.sha256 + '.json';

export function validateMethodRouteRoot(root) {
  check(sameKeys(root, ['version', 'scope', 'predecessor_manifest_ref', 'predecessor_publication_ref', 'methods',
    'original_retrieval_claimed', 'source_support_certified', 'default_max_hops', 'max_hops', 'max_candidates', 'max_visited_nodes', 'API_calls']), 'closed schema');
  check(root.version === 'source-method-route-catalog/1' && root.scope === 'POSTSELECTION_SOURCE_INSPECTION_ONLY' &&
    root.original_retrieval_claimed === false && root.source_support_certified === false && root.API_calls === 0 &&
    root.default_max_hops === 4 && root.max_hops === 6 && root.max_candidates === 64 && root.max_visited_nodes === 10000,
    'source-only scope/unchanged limits');
  check(manifest(root.predecessor_manifest_ref), 'predecessor manifest');
  const old = root.predecessor_publication_ref;
  check(sameKeys(old, ['path', 'bytes', 'sha256']) && SHA.test(old.sha256) && Number.isSafeInteger(old.bytes) && old.bytes > 0 &&
    old.bytes <= 1048576 && old.path === 'data/fresh-saved-v1/publications/' + old.sha256 + '.json', 'predecessor publication');
  check(Array.isArray(root.methods) && root.methods.length >= 24 && root.methods.length <= 128, 'bounded method inventory');
  const seen = new Set(); let predecessors = 0;
  for (const row of root.methods) {
    check(sameKeys(row, ['source_method_sha256', 'case_id', 'query_sha256', 'catalog_manifest_ref', 'predecessor']) &&
      SHA.test(row.source_method_sha256) && SHA.test(row.query_sha256) && typeof row.case_id === 'string' && row.case_id &&
      typeof row.predecessor === 'boolean' && manifest(row.catalog_manifest_ref) && !seen.has(row.source_method_sha256), 'exact unique method row');
    seen.add(row.source_method_sha256);
    if (row.predecessor) {
      predecessors++;
      check(['path', 'bytes', 'sha256'].every(k => row.catalog_manifest_ref[k] === root.predecessor_manifest_ref[k]), 'old method changed catalog');
    }
  }
  check(predecessors === 24, 'all old24 retained');
  return root;
}

export function manifestForVerifiedMethod(root, method) {
  validateMethodRouteRoot(root);
  check(SHA.test(method?.sha256) && SHA.test(method?.query_sha256) && typeof method?.public_case?.case_id === 'string', 'verified method projection required');
  const row = root.methods.find(row => row.source_method_sha256 === method.sha256);
  if (!row) return null;
  check(row.case_id === method.public_case.case_id && row.query_sha256 === method.query_sha256, 'method case/query differs');
  return Object.freeze({...row.catalog_manifest_ref});
}


const encode = value => Array.isArray(value) ? '[' + value.map(encode).join(',') + ']' :
  value && typeof value === 'object' ? '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + encode(value[k])).join(',') + '}' : JSON.stringify(value);
const canonical = value => encode(value).replace(/[\u007f-\uffff]/g, c => String.fromCharCode(92) + 'u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const freeze = value => {if (value && typeof value === 'object' && !Object.isFrozen(value)) {Object.values(value).forEach(freeze); Object.freeze(value);} return value;};
const abort = signal => {if (signal?.aborted) throw new DOMException('Method catalog selection cancelled', 'AbortError');};
const roots = new WeakMap();

export async function loadMethodRouteCatalog({manifestRef, fetchBytes, signal} = {}) {
  check(manifest(manifestRef) && typeof fetchBytes === 'function', 'exact pinned root transport required');
  abort(signal); const snapshot = canonical(manifestRef), pinned = freeze({...manifestRef});
  const received = await fetchBytes(pinned, {signal}); abort(signal);
  check(received instanceof Uint8Array && received.length === pinned.bytes && canonical(manifestRef) === snapshot, 'root bytes/ref changed');
  const raw = new Uint8Array(received);
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw))].map(n => n.toString(16).padStart(2, '0')).join('');
  check(digest === pinned.sha256, 'root hash changed');
  const text = new TextDecoder('utf-8', {fatal: true}).decode(raw), value = JSON.parse(text);
  check(canonical(value) === text, 'canonical root required; duplicate keys/numeric aliases forbidden');
  validateMethodRouteRoot(value); abort(signal);
  const result = freeze({version: value.version, manifest_sha256: digest, method_count: value.methods.length});
  roots.set(result, freeze(value)); return result;
}

export function methodRouteManifest(catalog, method) {
  const root = roots.get(catalog); check(root, 'root did not come from verified loader');
  return manifestForVerifiedMethod(root, method);
}

export function createMethodRouteCatalogResolver({rootRef = null, defaultRef, fetchBytes, loadCatalog}) {
  check(manifest(defaultRef) && (rootRef === null || manifest(rootRef)) &&
    typeof fetchBytes === 'function' && typeof loadCatalog === 'function', 'closed resolver configuration');
  const original = freeze({...defaultRef}), configuredRoot = rootRef && freeze({...rootRef}), catalogs = new Map();
  let rootPending = null;
  const getRoot = () => {
    if (!rootPending) {
      const pending = loadMethodRouteCatalog({manifestRef: configuredRoot, fetchBytes}).then(root => {
        check(canonical(roots.get(root).predecessor_manifest_ref) === canonical(original), 'configured predecessor differs');
        return root;
      }); rootPending = pending;
      pending.catch(() => {if (rootPending === pending) rootPending = null;});
    }
    return rootPending;
  };
  const getCatalog = ref => {
    const previous = catalogs.get(ref.sha256);
    if (previous) {check(previous.binding === canonical(ref), 'cached manifest size/path changed'); return previous.pending;}
    const pinned = freeze({...ref}), pending = Promise.resolve().then(() => loadCatalog({manifestRef: pinned, fetchBytes}));
    catalogs.set(ref.sha256, {binding: canonical(ref), pending});
    pending.catch(() => {if (catalogs.get(ref.sha256)?.pending === pending) catalogs.delete(ref.sha256);});
    return pending;
  };
  return async (method, {signal, assertCurrent} = {}) => {
    const snapshot = canonical([method?.sha256, method?.query_sha256, method?.public_case?.case_id]);
    const current = () => {abort(signal); check(assertCurrent?.() !== false &&
      canonical([method?.sha256, method?.query_sha256, method?.public_case?.case_id]) === snapshot, 'caller/method changed');};
    current(); let ref = original;
    if (configuredRoot) {
      const root = await getRoot(); current();
      ref = methodRouteManifest(root, method) || original;
    }
    const result = await getCatalog(ref); current(); return result;
  };
}

