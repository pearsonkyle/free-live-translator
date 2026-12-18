#!/usr/bin/env bash
# Run after check-site.sh on the domain-root build. Keep Pages artifacts unchanged.
set -euo pipefail
site=${1:-dist}
archive=${2:-space.tar}
node --input-type=module - "$site" <<'JS'
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const root = process.argv[2];
const read = (path) => readFile(join(root, path), 'utf8');
const manifest = JSON.parse(await read('manifest.webmanifest'));
assert.equal(manifest.scope, '/', 'Space requires BASE_PATH=/');
assert.equal(manifest.start_url, '/');
assert.equal((await read('revision.txt')).trim(), process.env.GITHUB_SHA || 'local');
const html = await read('index.html');
assert(html.includes('src="/assets/') && html.includes('src="/registerSW.js"'));
assert.equal(await read('learn/story/lore-mo/index.html'), html);
assert((await read('sw.js')).length > 0);
const card = await readFile('deploy/space/README.md', 'utf8');
assert.match(card, /^sdk: static$/m);
assert.match(card, /^app_file: index\.html$/m);
for (const file of await readdir(root, { recursive: true, withFileTypes: true })) {
  assert(!file.isSymbolicLink() && !/\.gguf$/i.test(file.name), 'Unexpected file: ' + file.name);
}
JS
# Add the card and screenshots only to the mirror archive.
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/showcase"
cp docs/images/{mo-stargazing,learn,clips-taxi,mo-phone}.png "$tmp/showcase/"
cp deploy/space/README.md "$tmp/"
tar -cf "$archive" -C "$site" . -C "$tmp" README.md showcase
tar -tf "$archive" > "$tmp/files"
for file in ./index.html ./revision.txt ./sw.js README.md showcase/{mo-stargazing,learn,clips-taxi,mo-phone}.png; do
  grep -Fxq "$file" "$tmp/files"
done
echo "Verified static Space archive for ${GITHUB_SHA:-local}"
