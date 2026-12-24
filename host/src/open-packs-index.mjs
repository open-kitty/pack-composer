import { readFile } from 'node:fs/promises';

const RELEASES = 'https://github.com/open-kitty/open-packs/releases';
const MAX_INDEX_BYTES = 2 * 1024 * 1024;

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
      text = await readFile(source.location, 'utf8');
    } else {
      if (source.kind === 'latest') {
        const release = await getJson(fetchFn, source.location);
        const asset = (release.assets ?? []).find((a) => /^registration-index-v.+\.json$/.test(a.name));
        if (!asset) {
          return { ok: false, status: 502, code: 'host_index_unavailable', detail: `The latest Open Packs release (${release.tag_name}) carries no registration index.` };
        }
        location = asset.browser_download_url;
      }
      text = await getText(fetchFn, location);
    }
    if (text.length > MAX_INDEX_BYTES) {
      return { ok: false, status: 502, code: 'host_index_unavailable', detail: 'The registration index is larger than the host reads.' };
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

async function getText(fetchFn, url) {
  const res = await fetchFn(url, { headers: { accept: 'application/json' }, redirect: 'follow' });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
}

async function getJson(fetchFn, url) {
  return JSON.parse(await getText(fetchFn, url));
}
