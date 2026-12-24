import { readFile } from 'node:fs/promises';

const RELEASES = 'https://github.com/open-kitty/open-packs/releases';
const MAX_INDEX_BYTES = 2 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 15_000;

/**
 * Reads Open Packs' published registration index, and says where it came
 * from and where its archives are published. The host keeps no copy: every
 * read goes to the source. The index is Open Packs' document, returned as
 * it is; the host interprets none of it beyond its tag.
 *
 * @param {import('./config.mjs').IndexSource} source
 * @param {typeof fetch} fetchFn
 * @returns {Promise<{ ok: true, body: object } | { ok: false, status: number, code: string, detail: string }>}
 */
export async function readOpenPacksIndex(source, fetchFn = fetch) {
  try {
    let text;
    let location = source.location;
    if (source.kind === 'file') {
      const bytes = await readFile(source.location);
      if (bytes.byteLength > MAX_INDEX_BYTES) throw new Error('it is larger than the host reads');
      text = bytes.toString('utf8');
    } else {
      if (source.kind === 'latest') {
        const release = await getJson(fetchFn, source.location);
        const asset = (release.assets ?? []).find((a) => /^registration-index-v.+\.json$/.test(a.name));
        if (!asset) {
          return { ok: false, status: 502, code: 'host_index_unavailable', detail: `The latest Open Packs release (${release.tag_name}) carries no registration index.` };
        }
        location = asset.browser_download_url;
        if (typeof location !== 'string' || !location.startsWith(`${RELEASES}/download/`)) {
          return { ok: false, status: 502, code: 'host_index_unavailable', detail: `The latest release names its index at an unexpected place: ${location}.` };
        }
      }
      text = await getText(fetchFn, location);
    }
    const index = JSON.parse(text);
    const tag = typeof index.tag === 'string' ? index.tag : null;
    const assetBaseUrl =
      source.assetBaseUrl ??
      (source.kind === 'latest' || source.kind === 'file' ? (tag ? `${RELEASES}/download/${tag}` : null) : null);
    return { ok: true, body: { source: { kind: source.kind, location }, assetBaseUrl, index } };
  } catch (error) {
    return {
      ok: false,
      status: 502,
      code: 'host_index_unavailable',
      detail: `The Open Packs registration index could not be read from ${source.location}: ${error.message}.`,
    };
  }
}

/** Reads a URL as text, within a time limit and a byte cap counted as it arrives. */
async function getText(fetchFn, url) {
  const res = await fetchFn(url, {
    headers: { accept: 'application/json' },
    redirect: 'follow',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  const declared = Number(res.headers.get('content-length') ?? '0');
  if (declared > MAX_INDEX_BYTES) throw new Error('it is larger than the host reads');
  if (!res.body) return '';
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.byteLength;
    if (size > MAX_INDEX_BYTES) throw new Error('it is larger than the host reads');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

async function getJson(fetchFn, url) {
  return JSON.parse(await getText(fetchFn, url));
}
