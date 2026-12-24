import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_STATIC = path.resolve(HERE, '../../web-ui/dist/web-ui/browser');

const LOOPBACK = new Set(['127.0.0.1', '::1', 'localhost']);

/**
 * @typedef {{
 *   listenHost: string,
 *   port: number,
 *   charterUrl: URL,
 *   token: string | null,
 *   tokenSource: string,
 *   staticDir: string,
 *   index: IndexSource,
 * }} HostConfig
 *
 * @typedef {{
 *   kind: 'file' | 'url' | 'latest',
 *   location: string,
 *   assetBaseUrl: string | null,
 * }} IndexSource
 */

/**
 * Reads the host's configuration from the environment.
 *
 * The host listens on loopback only and forwards to a Charter on loopback only:
 * it is a local, single-operator adapter (Front Door III, Q2), not a service to
 * expose on a network.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {HostConfig}
 */
export function loadConfig(env) {
  const listenHost = env.PACK_COMPOSER_HOST ?? '127.0.0.1';
  if (!LOOPBACK.has(listenHost)) {
    throw new Error(
      `PACK_COMPOSER_HOST must be a loopback address (127.0.0.1, ::1 or localhost); got '${listenHost}'.`,
    );
  }

  const port = Number(env.PACK_COMPOSER_PORT ?? '4310');
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PACK_COMPOSER_PORT must be a port number; got '${env.PACK_COMPOSER_PORT}'.`);
  }

  const charterUrl = new URL(env.CHARTER_URL ?? 'http://127.0.0.1:18080');
  if (charterUrl.protocol !== 'http:' || !LOOPBACK.has(charterUrl.hostname.replace(/^\[|\]$/g, ''))) {
    throw new Error(
      `CHARTER_URL must be an http URL on loopback, as Charter serves; got '${charterUrl.href}'.`,
    );
  }

  let token = null;
  let tokenSource = 'none';
  if (env.CHARTER_TOKEN_FILE) {
    token = readFileSync(env.CHARTER_TOKEN_FILE, 'utf8').trim();
    tokenSource = 'CHARTER_TOKEN_FILE';
  } else if (env.CHARTER_TOKEN) {
    token = env.CHARTER_TOKEN.trim();
    tokenSource = 'CHARTER_TOKEN';
  }
  if (token !== null && token.length === 0) {
    throw new Error(`${tokenSource} is empty.`);
  }

  return {
    index: indexSourceOf(env),
    listenHost,
    port,
    charterUrl,
    token,
    tokenSource,
    staticDir: path.resolve(env.PACK_COMPOSER_STATIC ?? DEFAULT_STATIC),
  };
}

const OPEN_PACKS_RELEASES = 'https://github.com/open-kitty/open-packs/releases';

/**
 * Where the Open Packs registration index is read from. In order: a local
 * file, an https URL, a named release, else the latest published release.
 * Charter stays authoritative for what is registered; the index only says
 * what Open Packs publishes.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {IndexSource}
 */
export function indexSourceOf(env) {
  const assetBase = env.OPEN_PACKS_ASSET_BASE_URL ?? null;
  if (assetBase !== null && !assetBase.startsWith('https://')) {
    throw new Error(`OPEN_PACKS_ASSET_BASE_URL must be an https URL; got '${assetBase}'.`);
  }
  if (env.OPEN_PACKS_INDEX_FILE) {
    return { kind: 'file', location: path.resolve(env.OPEN_PACKS_INDEX_FILE), assetBaseUrl: assetBase };
  }
  if (env.OPEN_PACKS_INDEX_URL) {
    const url = env.OPEN_PACKS_INDEX_URL;
    if (!url.startsWith('https://')) throw new Error(`OPEN_PACKS_INDEX_URL must be an https URL; got '${url}'.`);
    return { kind: 'url', location: url, assetBaseUrl: assetBase ?? url.slice(0, url.lastIndexOf('/')) };
  }
  if (env.OPEN_PACKS_RELEASE) {
    const tag = env.OPEN_PACKS_RELEASE;
    if (!/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/.test(tag)) {
      throw new Error(`OPEN_PACKS_RELEASE must be a release tag such as v0.3.0; got '${tag}'.`);
    }
    return {
      kind: 'url',
      location: `${OPEN_PACKS_RELEASES}/download/${tag}/registration-index-${tag}.json`,
      assetBaseUrl: assetBase ?? `${OPEN_PACKS_RELEASES}/download/${tag}`,
    };
  }
  return { kind: 'latest', location: 'https://api.github.com/repos/open-kitty/open-packs/releases/latest', assetBaseUrl: assetBase };
}
