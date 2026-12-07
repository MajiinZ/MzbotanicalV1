'use strict';
// Uses a short-lived Firebase ID token; Firestore rules still authorize every read.
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');

async function collectCatalog(project, token, request = fetch) {
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project || '')) throw new Error('Set a valid MZ_FIREBASE_PROJECT_ID.');
  if (!token || /\s/.test(token)) throw new Error('Set MZ_FIREBASE_ID_TOKEN to a short-lived owner ID token.');
  const collections = {};
  for (const collection of ['product', 'products']) {
    const prefix = `projects/${project}/databases/(default)/documents/${collection}/`;
    const documents = [], seenPages = new Set(), seenDocuments = new Set();
    let pageToken = '';
    do {
      const url = new URL(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${collection}`);
      url.searchParams.set('pageSize', '1000');
      if (pageToken) url.searchParams.set('pageToken', pageToken);
      const response = await request(url, {headers: {Authorization: `Bearer ${token}`}, signal: AbortSignal.timeout(30000)});
      if (!response.ok) throw new Error(`Catalog read failed (${response.status}); no backup was written. Check owner authorization and connectivity.`);
      const page = await response.json();
      if (page.documents !== undefined && !Array.isArray(page.documents)) throw new Error('Invalid catalog response.');
      for (const document of page.documents || []) {
        if (typeof document.name !== 'string' || !document.name.startsWith(prefix) || seenDocuments.has(document.name)) throw new Error('Invalid or duplicate catalog document.');
        seenDocuments.add(document.name);
        documents.push(document); // Preserve Firestore typed fields and timestamps without schema loss.
      }
      pageToken = page.nextPageToken || '';
      if (typeof pageToken !== 'string' || (pageToken && seenPages.has(pageToken))) throw new Error('Invalid catalog pagination.');
      if (pageToken) seenPages.add(pageToken);
    } while (pageToken);
    collections[collection] = documents;
  }
  return {schemaVersion: 1, project, exportedAt: new Date().toISOString(), collections};
}

async function main() {
  const snapshot = await collectCatalog(process.env.MZ_FIREBASE_PROJECT_ID, process.env.MZ_FIREBASE_ID_TOKEN);
  const output = path.resolve(process.argv[2] || 'catalog-backups');
  await fs.mkdir(output, {recursive: true});
  const filename = `catalog-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  const contents = JSON.stringify(snapshot, null, 2) + '\n';
  await fs.writeFile(path.join(output, filename), contents, {flag: 'wx', mode: 0o600});
  await fs.writeFile(path.join(output, filename + '.sha256'), createHash('sha256').update(contents).digest('hex') + '\n', {flag: 'wx', mode: 0o600});
  console.log(`Saved ${snapshot.collections.product.length + snapshot.collections.products.length} catalog documents to ${filename}.`);
}
module.exports = {collectCatalog};
if (require.main === module) main().catch(() => { console.error('Catalog backup failed. Check the project, short-lived owner token, permissions and output directory.'); process.exitCode = 1; });
