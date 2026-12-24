// The Charter operations this host forwards, and nothing else.
//
// The host is a transport adapter, not a proxy with privileges of its own: it
// forwards a request only when its method and path match an operation listed
// here. Reads are any GET under Charter's /api/v1 root, because what a token may
// read is decided by Charter from the token's scopes. Writes are listed one by
// one, so that a write the interface does not offer cannot be sent through the
// host, whatever token it holds.

const SEGMENT = '[A-Za-z0-9._~%-]+';

/**
 * @typedef {{ id: string, method: string, pattern: RegExp }} Operation
 */

const ID = SEGMENT;

/**
 * The writes the interface offers, by Charter operation id. Each still needs
 * the token's scope, which Charter judges.
 * @type {Operation[]}
 */
export const WRITE_OPERATIONS = [
  // Activation administration (slice S3).
  { id: 'createActivation', method: 'POST', pattern: /^\/activations$/ },
  { id: 'replaceActivation', method: 'PUT', pattern: new RegExp(`^/activations/${ID}$`) },
  { id: 'deleteActivation', method: 'DELETE', pattern: new RegExp(`^/activations/${ID}$`) },
  { id: 'selectActivationArtifact', method: 'PUT', pattern: new RegExp(`^/activations/${ID}/selections/${ID}/${ID}$`) },
  { id: 'unselectActivationArtifact', method: 'DELETE', pattern: new RegExp(`^/activations/${ID}/selections/${ID}/${ID}$`) },
  { id: 'deactivateActivationArtifact', method: 'PUT', pattern: new RegExp(`^/activations/${ID}/exclusions/${ID}/${ID}$`) },
  { id: 'reactivateActivationArtifact', method: 'DELETE', pattern: new RegExp(`^/activations/${ID}/exclusions/${ID}/${ID}$`) },
  { id: 'applyActivationPreset', method: 'PUT', pattern: new RegExp(`^/activations/${ID}/presets/${ID}$`) },
  // Pack registration (slice S4): a whole pack from a source, or from an
  // uploaded archive. Removing a pack and the per-artefact writes (authoring)
  // are not offered.
  { id: 'registerPackFromSource', method: 'POST', pattern: /^\/packs$/ },
  { id: 'registerPackFromArchive', method: 'PUT', pattern: new RegExp(`^/packs/${ID}$`) },
];

/** @type {Operation} */
const READ = { id: 'read', method: 'GET', pattern: new RegExp(`^/(?:${SEGMENT}(?:/${SEGMENT})*)?/?$`) };

/**
 * Finds the operation a request names, or null when the host does not forward it.
 * @param {string} method
 * @param {string} path the path below Charter's /api/v1 root, starting with '/'
 * @returns {Operation | null}
 */
export function matchOperation(method, path) {
  if (path.split('/').some((segment) => segment === '..' || segment === '.')) {
    return null;
  }
  if (method === 'GET' || method === 'HEAD') {
    return READ.pattern.test(path) ? READ : null;
  }
  return WRITE_OPERATIONS.find((op) => op.method === method && op.pattern.test(path)) ?? null;
}

export { SEGMENT };
