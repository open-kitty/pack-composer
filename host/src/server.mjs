import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';

import { matchOperation } from './operations.mjs';
import { readOpenPacksIndex } from './open-packs-index.mjs';

export const CHARTER_PREFIX = '/api/charter';
export const HOST_INFO_PATH = '/host/info';
export const INDEX_PATH = '/host/open-packs-index';
export const INTENT_HEADER = 'x-pack-composer-intent';

/** Request headers the host passes on to Charter. Nothing a browser adds goes further. */
const FORWARDED_REQUEST_HEADERS = ['accept', 'content-type', 'content-length', 'if-match', 'if-none-match'];

/** Response headers the host passes back from Charter. */
const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'content-length',
  'etag',
  'location',
  'retry-after',
  'www-authenticate',
  'charter-contract-version',
  'charter-worktree',
  'charter-source-fingerprint',
  'content-security-policy',
  'content-disposition',
];

/**
 * The policy a forwarded answer carries when Charter sends none. The page only
 * ever fetches these answers; none is a document to run. Without it, an asset
 * payload a pack declares as HTML or script would run in the host's origin
 * and could send writes the host takes for the page's own.
 */
const FORWARDED_CSP = "sandbox; default-src 'none'";

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'cross-origin-resource-policy': 'same-origin',
};

const PAGE_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; " +
  "connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'";

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

/**
 * Answers a problem in Charter's problem+json shape, marked as the host's own
 * so the interface never mistakes it for a refusal by Charter.
 */
function hostProblem(res, status, code, title, detail) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'content-type': 'application/problem+json',
    'cache-control': 'no-store',
    'x-pack-composer-host': code,
  });
  res.end(JSON.stringify({ type: 'about:blank', title, status, code, detail }));
}

/**
 * Whether the Host header names this host on loopback. A page on another site
 * that resolves its own name to 127.0.0.1 (DNS rebinding) sends its own name,
 * and is refused here.
 */
function hostHeaderIsLoopback(req, port) {
  const value = req.headers.host;
  if (!value) return false;
  const allowed = [`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`];
  return allowed.includes(value.toLowerCase());
}

/**
 * A write must come from this host's own page: the browser's Origin (or
 * Sec-Fetch-Site) says it is same-origin, and the request carries the intent
 * header, which a cross-site page cannot add without a CORS preflight this
 * host never grants.
 */
function writeIsFromOwnPage(req) {
  const site = req.headers['sec-fetch-site'];
  if (site !== undefined && site !== 'same-origin') return false;
  const origin = req.headers.origin;
  if (origin !== undefined) {
    const expected = `http://${req.headers.host}`;
    if (origin.toLowerCase() !== expected.toLowerCase()) return false;
  }
  if (site === undefined && origin === undefined) return false;
  return req.headers[INTENT_HEADER] === 'write';
}

/**
 * Creates the host's request handler.
 * @param {import('./config.mjs').HostConfig} config
 * @param {{ port: () => number, fetch?: typeof fetch }} runtime the port actually listened on, and the fetch used for the index
 */
export function createHandler(config, runtime) {
  return async function handle(req, res) {
    const port = runtime.port();
    if (!hostHeaderIsLoopback(req, port)) {
      hostProblem(res, 421, 'host_not_accepted', 'Host not accepted', 'This host answers only requests addressed to it on loopback.');
      return;
    }

    // Refuse dot segments before the URL is normalised, so a path never climbs
    // out of the prefix it names, written plainly or percent-encoded.
    const rawPath = (req.url ?? '/').split('?')[0];
    if (/(^|\/)(\.|%2e){1,2}(\/|$)/i.test(rawPath)) {
      hostProblem(res, 400, 'host_bad_request', 'Bad request', 'The path holds a dot segment.');
      return;
    }

    let url;
    try {
      url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    } catch {
      hostProblem(res, 400, 'host_bad_request', 'Bad request', 'The request target is not a valid URL.');
      return;
    }

    if (url.pathname === HOST_INFO_PATH && req.method === 'GET') {
      res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(
        JSON.stringify({
          charterUrl: config.charterUrl.origin,
          tokenConfigured: config.token !== null,
          tokenSource: config.tokenSource,
          openPacksIndex: config.index.kind === 'file' ? 'a local file' : config.index.location,
        }),
      );
      return;
    }

    if (url.pathname === INDEX_PATH && req.method === 'GET') {
      const answer = await readOpenPacksIndex(config.index, runtime.fetch ?? fetch);
      if (!answer.ok) {
        hostProblem(res, answer.status, answer.code, 'Open Packs index unavailable', answer.detail);
        return;
      }
      res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(answer.body));
      return;
    }

    if (url.pathname === CHARTER_PREFIX || url.pathname.startsWith(`${CHARTER_PREFIX}/`)) {
      await forwardToCharter(config, req, res, url);
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      hostProblem(res, 405, 'host_method_not_allowed', 'Method not allowed', 'The host serves only its page here.');
      return;
    }
    await serveStatic(config, req, res, url);
  };
}

async function forwardToCharter(config, req, res, url) {
  const method = req.method ?? 'GET';
  const subPath = url.pathname.slice(CHARTER_PREFIX.length) || '/';
  if (/%2f|%5c/i.test(subPath)) {
    // An encoded separator would name one segment to this host and several to
    // Charter, so the operation list could not say what is forwarded.
    hostProblem(res, 400, 'host_bad_request', 'Bad request', 'The path holds an encoded slash or backslash.');
    return;
  }
  const operation = matchOperation(method, subPath);
  if (!operation) {
    hostProblem(
      res,
      405,
      'host_operation_not_offered',
      'Operation not offered by this host',
      `The host does not forward ${method} ${subPath}. It forwards Charter reads and the writes this interface offers, nothing else.`,
    );
    return;
  }
  if (method !== 'GET' && method !== 'HEAD' && !writeIsFromOwnPage(req)) {
    hostProblem(
      res,
      403,
      'host_write_not_from_page',
      'Write not accepted',
      'A write must come from this host\u2019s own page, carrying its intent header.',
    );
    return;
  }
  if (config.token === null) {
    hostProblem(
      res,
      503,
      'host_token_missing',
      'No Charter token configured',
      'Start the host with CHARTER_TOKEN_FILE (or CHARTER_TOKEN) naming a token Charter accepts.',
    );
    return;
  }

  const headers = {};
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = req.headers[name];
    if (value !== undefined) headers[name] = value;
  }
  headers.authorization = `Bearer ${config.token}`;
  headers.host = config.charterUrl.host;

  const target = new URL(`/api/v1${subPath}${url.search}`, config.charterUrl);

  await new Promise((resolve) => {
    // node:http, not fetch: the platform fetch adds Sec-Fetch-Mode, which
    // Charter's browser guard refuses (Front Door II, evidence E-2).
    const upstream = http.request(
      target,
      { method, headers, timeout: 60_000 },
      (charterRes) => {
        const out = { ...SECURITY_HEADERS, 'cache-control': 'no-store' };
        for (const name of FORWARDED_RESPONSE_HEADERS) {
          const value = charterRes.headers[name];
          if (value !== undefined) out[name] = value;
        }
        if (out['content-security-policy'] === undefined) out['content-security-policy'] = FORWARDED_CSP;
        res.writeHead(charterRes.statusCode ?? 502, out);
        charterRes.pipe(res);
        charterRes.on('end', resolve);
        // An answer cut off mid-body must end the page's request too, or it
        // waits for ever: pipe does not end its destination on a source error.
        const cutOff = () => {
          if (!charterRes.complete) res.destroy();
          resolve();
        };
        charterRes.on('error', cutOff);
        charterRes.on('aborted', cutOff);
        charterRes.on('close', () => {
          if (!charterRes.complete) cutOff();
        });
      },
    );
    // A page that goes away takes its forwarded request with it.
    res.on('close', () => {
      if (!res.writableFinished) upstream.destroy();
    });
    upstream.on('timeout', () => upstream.destroy(new Error('timed out')));
    upstream.on('error', (error) => {
      if (!res.headersSent) {
        hostProblem(
          res,
          502,
          'host_charter_unavailable',
          'Charter is unavailable',
          `The host could not reach Charter at ${config.charterUrl.origin}: ${error.message}.`,
        );
      } else {
        res.destroy();
      }
      resolve();
    });
    req.pipe(upstream);
  });
}

async function serveStatic(config, req, res, url) {
  const root = config.staticDir;
  let relative;
  try {
    relative = decodeURIComponent(url.pathname);
  } catch {
    hostProblem(res, 400, 'host_bad_request', 'Bad request', 'The path is not valid.');
    return;
  }
  let file = path.resolve(root, `.${relative}`);
  if (file !== root && !file.startsWith(root + path.sep)) {
    hostProblem(res, 404, 'host_not_found', 'Not found', 'No such file.');
    return;
  }

  let info = await stat(file).catch(() => null);
  if (info?.isDirectory()) {
    file = path.join(file, 'index.html');
    info = await stat(file).catch(() => null);
  }
  if (!info?.isFile()) {
    // Routes of the single-page interface fall back to its page; a missing asset does not.
    if (path.extname(relative) !== '') {
      hostProblem(res, 404, 'host_not_found', 'Not found', 'No such file.');
      return;
    }
    file = path.join(root, 'index.html');
    info = await stat(file).catch(() => null);
    if (!info?.isFile()) {
      hostProblem(
        res,
        503,
        'host_page_missing',
        'The interface is not built',
        'Build the web UI first (npm run build in web-ui), or set PACK_COMPOSER_STATIC.',
      );
      return;
    }
  }

  const type = CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream';
  const headers = { ...SECURITY_HEADERS, 'content-type': type, 'content-length': info.size };
  if (type.startsWith('text/html')) {
    headers['content-security-policy'] = PAGE_CSP;
    headers['cache-control'] = 'no-cache';
  }
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(file).pipe(res);
}

/**
 * Starts the host. Resolves once it listens.
 * @param {import('./config.mjs').HostConfig} config
 * @param {{ fetch?: typeof fetch }} [options]
 * @returns {Promise<{ server: http.Server, port: number, close: () => Promise<void> }>}
 */
export function startHost(config, options = {}) {
  let actualPort = config.port;
  const server = http.createServer(createHandler(config, { port: () => actualPort, fetch: options.fetch }));
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, config.listenHost, () => {
      const address = server.address();
      actualPort = typeof address === 'object' && address ? address.port : config.port;
      resolve({
        server,
        port: actualPort,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}
