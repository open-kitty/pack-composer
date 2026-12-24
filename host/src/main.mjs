#!/usr/bin/env node
import { loadConfig } from './config.mjs';
import { startHost } from './server.mjs';

let config;
try {
  config = loadConfig(process.env);
} catch (error) {
  console.error(`pack-composer host: ${error.message}`);
  process.exit(2);
}

const { port } = await startHost(config);
const address = config.listenHost.includes(':') ? `[${config.listenHost}]` : config.listenHost;
console.log(`Pack Composer is served at http://${address}:${port}/`);
console.log(`It forwards to Charter at ${config.charterUrl.origin} with the token from ${config.tokenSource}.`);
console.log(`It reads the Open Packs registration index from ${config.index.kind === 'latest' ? 'the latest Open Packs release' : config.index.location}.`);
if (config.token === null) {
  console.log('No token is configured: every Charter request will be answered host_token_missing.');
}
