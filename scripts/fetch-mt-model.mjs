// Downloads the offline translation models (opus-mt, 8-bit ONNX) and the ONNX
// Runtime WebAssembly files, and lays them out under public/mt/ so the app
// serves them from its own origin:
//
//   public/mt/manifest.json                 sizes + SHA-256 of every file
//   public/mt/ort/*                         ONNX Runtime (from node_modules)
//   public/mt/models/<model id>/...         model files; large ones split
//                                           into 20 MiB "<name>.partNNN" files
//
// Nothing here is committed to git. Run with: npm run models
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { copyFile, mkdir, open, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODELS } from './mt-config.mjs';

const ORT_FILES = ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'];
const PART_SIZE = 20 * 1024 * 1024;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'mt');
const manifestPath = join(outDir, 'manifest.json');
const ortDir = join(root, 'node_modules', 'onnxruntime-web', 'dist');
/** Identifies the exact set of model commits in the manifest. */
const REVISION = MODELS.map((model) => model.revision.slice(0, 12)).join('+');

/** Whole files, laid out so Node tools can use the revision directory as a local model path. */
function cachePath(model, file) {
  return join(root, '.cache', 'mt', model.revision, ...model.id.split('/'), file);
}

async function sha256File(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) {
    hash.update(chunk);
  }
  return hash.digest('hex');
}

async function ortVersion() {
  const pkg = JSON.parse(
    await readFile(join(root, 'node_modules', 'onnxruntime-web', 'package.json'), 'utf8'),
  );
  return pkg.version;
}

async function isUpToDate(expectedOrt) {
  if (!existsSync(manifestPath)) {
    return false;
  }
  try {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    if (manifest.revision !== REVISION || manifest.ort !== expectedOrt) {
      return false;
    }
    for (const file of manifest.files) {
      for (const part of file.parts) {
        if ((await stat(join(outDir, part.path))).size !== part.size) {
          return false;
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}

async function download(model, file) {
  const target = cachePath(model, file);
  const pinned = model.sha256[file];
  if (!pinned) {
    throw new Error(`No pinned checksum for ${model.id}/${file}`);
  }
  if (existsSync(target) && (await sha256File(target)) === pinned) {
    return target;
  }
  await mkdir(dirname(target), { recursive: true });
  const url = `https://huggingface.co/${model.id}/resolve/${model.revision}/${file}`;
  console.log(`Downloading ${url}`);
  execFileSync('curl', ['-fL', '--retry', '3', '--silent', '--show-error', '-o', target, url], {
    stdio: 'inherit',
  });
  const actual = await sha256File(target);
  if (actual !== pinned) {
    await rm(target, { force: true });
    throw new Error(`Checksum mismatch for ${model.id}/${file}: expected ${pinned}, got ${actual}`);
  }
  return target;
}

/** Copies a file into public/mt, splitting it into parts if it is large. */
async function place(source, relPath) {
  const { size } = await stat(source);
  const sha256 = await sha256File(source);
  const dest = join(outDir, relPath);
  await mkdir(dirname(dest), { recursive: true });
  if (size <= PART_SIZE) {
    await copyFile(source, dest);
    return { path: relPath, size, sha256, parts: [{ path: relPath, size, sha256 }] };
  }
  const parts = [];
  const input = await open(source, 'r');
  try {
    const buffer = Buffer.alloc(PART_SIZE);
    for (let offset = 0, index = 0; offset < size; index++) {
      const { bytesRead } = await input.read(buffer, 0, PART_SIZE, offset);
      const partPath = `${relPath}.part${String(index).padStart(3, '0')}`;
      const chunk = buffer.subarray(0, bytesRead);
      await writeFile(join(outDir, partPath), chunk);
      parts.push({
        path: partPath,
        size: bytesRead,
        sha256: createHash('sha256').update(chunk).digest('hex'),
      });
      offset += bytesRead;
    }
  } finally {
    await input.close();
  }
  return { path: relPath, size, sha256, parts };
}

async function main() {
  const ort = await ortVersion();
  if (await isUpToDate(ort)) {
    console.log(`public/mt is up to date (${REVISION}, onnxruntime-web ${ort}).`);
    return;
  }
  await rm(outDir, { recursive: true, force: true });
  const files = [];
  for (const file of ORT_FILES) {
    files.push(await place(join(ortDir, file), `ort/${file}`));
  }
  for (const model of MODELS) {
    for (const file of model.files) {
      files.push(await place(await download(model, file), `models/${model.id}/${file}`));
    }
  }
  const [forward, reverse] = MODELS;
  const manifest = { model: forward.id, reverseModel: reverse.id, revision: REVISION, ort, files };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  const totalMb = (files.reduce((n, f) => n + f.size, 0) / 1048576).toFixed(1);
  console.log(`Wrote ${manifestPath}: ${String(files.length)} files, ${totalMb} MB total.`);
}

await main();
