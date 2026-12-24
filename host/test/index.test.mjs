import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { indexSourceOf } from '../src/config.mjs';
import { readOpenPacksIndex } from '../src/open-packs-index.mjs';

const INDEX = { schema_version: 1, tag: 'v0.3.0', commit: 'abc', packs: [{ name: 'foundation', asset: 'foundation-v0.3.0.tar.gz', sha256: 'f'.repeat(64), version: '3.14.0', level: 'built-in', depends_on: [] }] };

test('the index source defaults to the latest Open Packs release', () => {
  assert.equal(indexSourceOf({}).kind, 'latest');
  assert.deepEqual(indexSourceOf({ OPEN_PACKS_RELEASE: 'v0.3.0' }), {
    kind: 'url',
    location: 'https://github.com/open-kitty/open-packs/releases/download/v0.3.0/registration-index-v0.3.0.json',
    assetBaseUrl: 'https://github.com/open-kitty/open-packs/releases/download/v0.3.0',
  });
  assert.throws(() => indexSourceOf({ OPEN_PACKS_INDEX_URL: 'http://x/i.json' }), /https/);
  assert.throws(() => indexSourceOf({ OPEN_PACKS_RELEASE: 'main' }), /release tag/);
});

test('an index file is read as it is, with its archives at its release', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pc-index-'));
  const file = path.join(dir, 'index.json');
  writeFileSync(file, JSON.stringify(INDEX));
  const answer = await readOpenPacksIndex(indexSourceOf({ OPEN_PACKS_INDEX_FILE: file }));
  assert.equal(answer.ok, true);
  assert.deepEqual(answer.body.index, INDEX);
  assert.equal(answer.body.assetBaseUrl, 'https://github.com/open-kitty/open-packs/releases/download/v0.3.0');
});

test('the latest release is found through its published asset', async () => {
  const seen = [];
  const fakeFetch = async (url) => {
    seen.push(url);
    if (url.endsWith('/releases/latest')) {
      return new Response(JSON.stringify({ tag_name: 'v0.3.0', assets: [{ name: 'registration-index-v0.3.0.json', browser_download_url: 'https://github.com/open-kitty/open-packs/releases/download/v0.3.0/registration-index-v0.3.0.json' }] }));
    }
    return new Response(JSON.stringify(INDEX));
  };
  const answer = await readOpenPacksIndex(indexSourceOf({}), fakeFetch);
  assert.equal(answer.ok, true);
  assert.equal(answer.body.source.location, 'https://github.com/open-kitty/open-packs/releases/download/v0.3.0/registration-index-v0.3.0.json');
  assert.equal(seen.length, 2);
});

test('an index larger than the cap is refused while it arrives', async () => {
  // 4 MiB in 1 MiB chunks, then the end: a regression fails on the assertion, not on memory.
  let sent = 0;
  const big = new ReadableStream({
    pull(controller) {
      if (sent++ < 4) controller.enqueue(new Uint8Array(1024 * 1024));
      else controller.close();
    },
  });
  const answer = await readOpenPacksIndex(indexSourceOf({ OPEN_PACKS_RELEASE: 'v0.3.0' }), async () => new Response(big));
  assert.equal(answer.ok, false);
  assert.match(answer.detail, /larger than the host reads/);
});

test("the latest release's index is read only from Open Packs' release downloads", async () => {
  const fakeFetch = async (url) =>
    url.endsWith('/releases/latest')
      ? new Response(JSON.stringify({ tag_name: 'v0.3.0', assets: [{ name: 'registration-index-v0.3.0.json', browser_download_url: 'https://elsewhere.example/registration-index-v0.3.0.json' }] }))
      : new Response(JSON.stringify(INDEX));
  const answer = await readOpenPacksIndex(indexSourceOf({}), fakeFetch);
  assert.equal(answer.ok, false);
  assert.equal(answer.code, 'host_index_unavailable');
});

test('an unreachable index is reported, not invented', async () => {
  const answer = await readOpenPacksIndex(indexSourceOf({ OPEN_PACKS_RELEASE: 'v9.9.9' }), async () => new Response('no', { status: 404 }));
  assert.equal(answer.ok, false);
  assert.equal(answer.code, 'host_index_unavailable');
});
