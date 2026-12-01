// Downloads the offline translation model (opus-mt-zh-en, 8-bit ONNX) and the
// ONNX Runtime WebAssembly files, and lays them out under public/mt/ so the app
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

const MODEL_ID = 'Xenova/opus-mt-zh-en';
// Pinned Hugging Face commit and file hashes; null means "not pinned yet".
const REVISION = process.env.MT_REVISION ?? 'main';
const PINNED_SHA256 = null;
const MODEL_FILES = [
  'config.json',
  'generation_config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'onnx/encoder_model_quantized.onnx',
  'onnx/decoder_model_merged_quantized.onnx',
];
const ORT_FILES = ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'];
const PART_SIZE = 20 * 1024 * 1024;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = join(root, '.cache', 'mt', REVISION);
const outDir = join(root, 'public', 'mt');
const manifestPath = join(outDir, 'manifest.json');
const ortDir = join(root, 'node_modules', 'onnxruntime-web', 'dist');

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

async function download(file) {
  const target = join(cacheDir, file);
  const pinned = PINNED_SHA256?.[file];
  if (existsSync(target) && (!pinned || (await sha256File(target)) === pinned)) {
    return target;
  }
  await mkdir(dirname(target), { recursive: true });
  const url = `https://huggingface.co/${MODEL_ID}/resolve/${REVISION}/${file}`;
  console.log(`Downloading ${url}`);
  execFileSync('curl', ['-fL', '--retry', '3', '--silent', '--show-error', '-o', target, url], {
    stdio: 'inherit',
  });
  const actual = await sha256File(target);
  if (pinned && actual !== pinned) {
    await rm(target, { force: true });
    throw new Error(`Checksum mismatch for ${file}: expected ${pinned}, got ${actual}`);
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
    console.log(`public/mt is up to date (${MODEL_ID}@${REVISION}, onnxruntime-web ${ort}).`);
    return;
  }
  await rm(outDir, { recursive: true, force: true });
  const files = [];
  for (const file of ORT_FILES) {
    files.push(await place(join(ortDir, file), `ort/${file}`));
  }
  for (const file of MODEL_FILES) {
    files.push(await place(await download(file), `models/${MODEL_ID}/${file}`));
  }
  const manifest = { model: MODEL_ID, revision: REVISION, ort, files };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  const totalMb = (files.reduce((n, f) => n + f.size, 0) / 1048576).toFixed(1);
  console.log(`Wrote ${manifestPath}: ${String(files.length)} files, ${totalMb} MB total.`);
  for (const file of files) {
    console.log(`${file.sha256}  ${String(file.size).padStart(10)}  ${file.path}`);
  }
}

await main();
