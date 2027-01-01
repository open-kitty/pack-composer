import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { loadConfig } from '../src/config.mjs';
import { startHost } from '../src/server.mjs';

/** A stand-in for Charter that records what reaches it. */
let charter;
let charterPort;
const seen = [];

let host;
let staticDir;

before(async () => {
  charter = http.createServer((req, res) => {
    let body = '';
    req.setEncoding('latin1');
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, headers: req.headers, body });
      res.writeHead(200, {
        'content-type': 'application/json',
        etag: '"sha256:abc"',
        'charter-contract-version': '0.2.0-rc.10',
        'retry-after': '5',
        'set-cookie': 'leak=1',
      });
      res.end(JSON.stringify({ ok: true }));
    });
  });
  await new Promise((r) => charter.listen(0, '127.0.0.1', r));
  charterPort = charter.address().port;

  staticDir = mkdtempSync(path.join(tmpdir(), 'pc-static-'));
  writeFileSync(path.join(staticDir, 'index.html'), '<!doctype html><title>pc</title>');
  mkdirSync(path.join(staticDir, 'assets'));
  writeFileSync(path.join(staticDir, 'assets', 'main.js'), 'console.log(1)');

  host = await startHost(
    loadConfig({
      PACK_COMPOSER_PORT: '0',
      CHARTER_URL: `http://127.0.0.1:${charterPort}`,
      CHARTER_TOKEN: 'secret-token',
      PACK_COMPOSER_STATIC: staticDir,
    }),
  );
});

after(async () => {
  await host.close();
  await new Promise((r) => charter.close(r));
});

function request(method, urlPath, headers = {}, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port: host.port, method, path: urlPath, headers: { host: `127.0.0.1:${host.port}`, ...headers } },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
      },
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

test('a read is forwarded with the token, without browser headers', async () => {
  seen.length = 0;
  const res = await request('GET', '/api/charter/offering?kind=directive', {
    origin: `http://127.0.0.1:${host.port}`,
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    cookie: 'a=b',
    accept: 'application/json',
  });
  assert.equal(res.status, 200);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, '/api/v1/offering?kind=directive');
  assert.equal(seen[0].headers.authorization, 'Bearer secret-token');
  assert.equal(seen[0].headers.origin, undefined);
  assert.equal(seen[0].headers['sec-fetch-site'], undefined);
  assert.equal(seen[0].headers['sec-fetch-mode'], undefined);
  assert.equal(seen[0].headers.cookie, undefined);
  assert.equal(seen[0].headers.host, `127.0.0.1:${charterPort}`);
});

test('Charter headers the interface needs come back; others do not', async () => {
  const res = await request('GET', '/api/charter/activations/a');
  assert.equal(res.headers.etag, '"sha256:abc"');
  assert.equal(res.headers['charter-contract-version'], '0.2.0-rc.10');
  assert.equal(res.headers['retry-after'], '5');
  assert.equal(res.headers['set-cookie'], undefined);
  // A forwarded answer never runs as a document in the host's origin.
  assert.equal(res.headers['content-security-policy'], "sandbox; default-src 'none'");
});

test('the token never reaches the page', async () => {
  const info = await request('GET', '/host/info');
  assert.equal(info.status, 200);
  assert.ok(!info.body.includes('secret-token'));
  assert.equal(JSON.parse(info.body).tokenConfigured, true);
});

test('a write the interface does not offer is refused before Charter sees it', async () => {
  seen.length = 0;
  for (const [method, p] of [
    ['DELETE', '/api/charter/packs/foundation'],
    ['PUT', '/api/charter/packs/foundation/artifacts/directive/D1'],
    ['PUT', '/api/charter/packs/foundation/relationships'],
  ]) {
    const res = await request(method, p, {
      origin: `http://127.0.0.1:${host.port}`,
      'sec-fetch-site': 'same-origin',
      'x-pack-composer-intent': 'write',
    });
    assert.equal(res.status, 405, `${method} ${p}`);
    assert.equal(JSON.parse(res.body).code, 'host_operation_not_offered');
  }
  assert.equal(seen.length, 0);
});

test('a request naming another host is refused (DNS rebinding)', async () => {
  seen.length = 0;
  const res = await request('GET', '/api/charter/offering', { host: `evil.example:${host.port}` });
  assert.equal(res.status, 421);
  assert.equal(seen.length, 0);
});

test('a path that climbs out is refused', async () => {
  for (const p of ['/api/charter/../../etc/passwd', '/api/charter/%2e%2e/info', '/../index.html', '/api/charter/packs%2Ffoundation', '/api/charter/packs%5cfoundation']) {
    const res = await request('GET', p);
    assert.equal(res.status, 400, p);
  }
});

test('Charter being down is reported as unavailable, by the host', async () => {
  const down = await startHost(
    loadConfig({ PACK_COMPOSER_PORT: '0', CHARTER_URL: 'http://127.0.0.1:1', CHARTER_TOKEN: 't', PACK_COMPOSER_STATIC: staticDir }),
  );
  try {
    const res = await new Promise((resolve, reject) => {
      http
        .get({ host: '127.0.0.1', port: down.port, path: '/api/charter/info', headers: { host: `127.0.0.1:${down.port}` } }, (r) => {
          let d = '';
          r.on('data', (c) => (d += c));
          r.on('end', () => resolve({ status: r.statusCode, headers: r.headers, body: d }));
        })
        .on('error', reject);
    });
    assert.equal(res.status, 502);
    assert.equal(res.headers['x-pack-composer-host'], 'host_charter_unavailable');
    assert.equal(JSON.parse(res.body).code, 'host_charter_unavailable');
  } finally {
    await down.close();
  }
});

test('the page and its assets are served; unknown routes fall back to the page', async () => {
  const page = await request('GET', '/');
  assert.equal(page.status, 200);
  assert.match(page.headers['content-security-policy'], /frame-ancestors 'none'/);
  const asset = await request('GET', '/assets/main.js');
  assert.equal(asset.status, 200);
  const route = await request('GET', '/packs/foundation');
  assert.equal(route.status, 200);
  assert.match(route.body, /<title>pc<\/title>/);
  const dotted = await request('GET', '/activations/my.project/relations?node=directive:a.b');
  assert.equal(dotted.status, 200);
  assert.match(dotted.body, /<title>pc<\/title>/);
  const missing = await request('GET', '/assets/nope.js');
  assert.equal(missing.status, 404);
});

test('configuration refuses a non-loopback listen address or Charter URL', () => {
  assert.throws(() => loadConfig({ PACK_COMPOSER_HOST: '0.0.0.0' }), /loopback/);
  assert.throws(() => loadConfig({ CHARTER_URL: 'http://charter.example:8080' }), /loopback/);
  assert.throws(() => loadConfig({ CHARTER_URL: 'https://127.0.0.1:8080' }), /http URL/);
});

test('an answer Charter cuts off mid-body ends the page request instead of hanging', { timeout: 5000 }, async () => {
  const broken = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.write('{"a":');
    setTimeout(() => res.socket.destroy(), 20);
  });
  await new Promise((r) => broken.listen(0, '127.0.0.1', r));
  const h = await startHost(
    loadConfig({ PACK_COMPOSER_PORT: '0', CHARTER_URL: `http://127.0.0.1:${broken.address().port}`, CHARTER_TOKEN: 't', PACK_COMPOSER_STATIC: staticDir }),
  );
  try {
    const outcome = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve('hung'), 2000);
      const req = http.get({ host: '127.0.0.1', port: h.port, path: '/api/charter/offering', headers: { host: `127.0.0.1:${h.port}` } }, (res) => {
        res.on('data', () => {});
        res.on('end', () => { clearTimeout(timer); resolve('ended'); });
        res.on('error', () => { clearTimeout(timer); resolve('cut'); });
        res.on('aborted', () => { clearTimeout(timer); resolve('cut'); });
      });
      req.on('error', () => { clearTimeout(timer); resolve('cut'); });
    });
    assert.equal(outcome, 'cut');
  } finally {
    // Close every connection first, so a regression fails on the assertion
    // instead of leaving close() waiting on the request it left open.
    h.server.closeAllConnections();
    broken.closeAllConnections();
    await h.close();
    await new Promise((r) => broken.close(r));
  }
});

test('an offered write from the page is forwarded with its precondition', async () => {
  seen.length = 0;
  const res = await request(
    'PUT',
    '/api/charter/activations/a/selections/directive/D1',
    {
      origin: `http://127.0.0.1:${host.port}`,
      'sec-fetch-site': 'same-origin',
      'x-pack-composer-intent': 'write',
      'if-match': '"sha256:abc"',
      'content-type': 'application/json',
    },
    '{}',
  );
  assert.equal(res.status, 200);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].method, 'PUT');
  assert.equal(seen[0].headers['if-match'], '"sha256:abc"');
  assert.equal(seen[0].body, '{}');
});

test('a write that is not from the page is refused before Charter sees it', async () => {
  seen.length = 0;
  const cases = [
    { name: 'no intent header', headers: { origin: `http://127.0.0.1:${host.port}`, 'sec-fetch-site': 'same-origin' } },
    { name: 'cross-site', headers: { origin: 'http://evil.example', 'sec-fetch-site': 'cross-site', 'x-pack-composer-intent': 'write' } },
    { name: 'no browser provenance', headers: { 'x-pack-composer-intent': 'write' } },
  ];
  for (const c of cases) {
    const res = await request('DELETE', '/api/charter/activations/a', c.headers);
    assert.equal(res.status, 403, c.name);
    assert.equal(JSON.parse(res.body).code, 'host_write_not_from_page', c.name);
  }
  assert.equal(seen.length, 0);
});

test('a registration from a source and an archive upload are forwarded as sent', async () => {
  seen.length = 0;
  const page = { origin: `http://127.0.0.1:${host.port}`, 'sec-fetch-site': 'same-origin', 'x-pack-composer-intent': 'write' };
  const src = await request('POST', '/api/charter/packs?dryRun=true', { ...page, 'content-type': 'application/json' }, '{"kind":"git","packId":"p"}');
  assert.equal(src.status, 200);
  const bytes = Buffer.from([0x1f, 0x8b, 0x08, 0x00, 0xff]);
  const up = await request('PUT', '/api/charter/packs/foundation', { ...page, 'content-type': 'application/gzip', 'content-length': String(bytes.length) }, bytes);
  assert.equal(up.status, 200);
  assert.equal(seen[0].url, '/api/v1/packs?dryRun=true');
  assert.equal(seen[1].method, 'PUT');
  assert.equal(seen[1].headers['content-type'], 'application/gzip');
  assert.equal(Buffer.from(seen[1].body, 'latin1').length, bytes.length);
});

test('removing a pack is not offered', async () => {
  const page = { origin: `http://127.0.0.1:${host.port}`, 'sec-fetch-site': 'same-origin', 'x-pack-composer-intent': 'write' };
  const res = await request('DELETE', '/api/charter/packs/foundation', page);
  assert.equal(res.status, 405);
});
