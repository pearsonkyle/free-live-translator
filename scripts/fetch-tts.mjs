// Downloads the sherpa-onnx text to speech runtime and voices and lays them
// out under public/tts/ for the app to serve from its own origin:
//
//   public/tts/manifest.json              sizes + SHA-256 of everything below
//   public/tts/runtime/*.js, *.wasm       runtime (about 12 MB, shared by all voices)
//   public/tts/voices/<id>/part-NNN.bin   one voice's files joined, in 20 MiB parts
//
// The runtime's glue script normally loads one voice baked into a data
// package; that loader is cut out (checked against exact markers) so voices can
// be written into its file system at run time. Nothing here is committed to
// git. Run with: npm run models
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RUNTIME, TTS_VERSION, VOICES } from './tts-config.mjs';

const PART_SIZE = 20 * 1024 * 1024;
const GLUE = 'sherpa-onnx-wasm-main-tts.js';
const API = 'sherpa-onnx-tts.js';
const WASM = 'sherpa-onnx-wasm-main-tts.wasm';

/** The data package loader runs from this marker up to the next one. */
const LOADER_START = 'if(!Module.expectedDataFileDownloads)';
const LOADER_END = 'var moduleOverrides=';
/** Upstream logs the whole config, which is noise in the console. */
const CONFIG_LOG = '    console.log(configObj)\n';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = join(root, '.cache', 'tts');
const outDir = join(root, 'public', 'tts');
const manifestPath = join(outDir, 'manifest.json');

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

async function sha256File(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) {
    hash.update(chunk);
  }
  return hash.digest('hex');
}

/** Stamp of the inputs, so an unchanged setup is not rebuilt. */
const STAMP = sha256(JSON.stringify({ TTS_VERSION, RUNTIME, VOICES: VOICES.map((v) => v.sha256) }));

async function isUpToDate() {
  if (!existsSync(manifestPath)) {
    return false;
  }
  try {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    if (manifest.stamp !== STAMP) {
      return false;
    }
    const entries = [
      ...Object.values(manifest.runtime),
      ...manifest.voices.flatMap((voice) => voice.bundle.parts),
    ];
    for (const entry of entries) {
      if ((await stat(join(outDir, entry.path))).size !== entry.size) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

async function ensureTarball(url, expected) {
  const tarball = join(cacheDir, url.slice(url.lastIndexOf('/') + 1));
  if (existsSync(tarball) && (await sha256File(tarball)) === expected) {
    return tarball;
  }
  console.log(`Downloading ${url}...`);
  execFileSync('curl', ['-fL', '--retry', '3', '--silent', '--show-error', '-o', tarball, url], {
    stdio: 'inherit',
  });
  const actual = await sha256File(tarball);
  if (actual !== expected) {
    await rm(tarball, { force: true });
    throw new Error(`Checksum mismatch for ${url}: expected ${expected}, got ${actual}`);
  }
  return tarball;
}

async function extract(tarball) {
  const dir = join(cacheDir, 'extract');
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  execFileSync('tar', ['-xjf', tarball, '-C', dir, '--no-same-owner'], { stdio: 'inherit' });
  const [top] = await readdir(dir);
  return join(dir, top);
}

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await walk(full)));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function entry(path, buffer) {
  return { path, size: buffer.length, sha256: sha256(buffer) };
}

async function writeEntry(relPath, buffer) {
  await mkdir(dirname(join(outDir, relPath)), { recursive: true });
  await writeFile(join(outDir, relPath), buffer);
  return entry(relPath, buffer);
}

function cutLoader(glue) {
  const start = glue.indexOf(LOADER_START);
  const end = glue.indexOf(LOADER_END);
  if (start < 0 || end < start || glue.indexOf(LOADER_START, start + 1) >= 0) {
    throw new Error('Text to speech glue changed: data package loader not found');
  }
  const cut = glue.slice(0, start) + glue.slice(end);
  if (cut.includes('loadPackage(') || !cut.includes('FS_createDataFile')) {
    throw new Error('Text to speech glue changed: unexpected result after cutting the loader');
  }
  return cut;
}

async function buildRuntime() {
  const dir = await extract(await ensureTarball(RUNTIME.url, RUNTIME.sha256));
  const glue = cutLoader(await readFile(join(dir, GLUE), 'utf8'));
  const api = await readFile(join(dir, API), 'utf8');
  if (!api.includes(CONFIG_LOG)) {
    throw new Error('Text to speech API script changed: config log line not found');
  }
  return {
    glue: await writeEntry(`runtime/${GLUE}`, Buffer.from(glue)),
    api: await writeEntry(`runtime/${API}`, Buffer.from(api.replace(CONFIG_LOG, ''))),
    wasm: await writeEntry(`runtime/${WASM}`, await readFile(join(dir, WASM))),
  };
}

async function buildVoice(voice) {
  const dir = await extract(await ensureTarball(voice.url, voice.sha256));
  const paths = (await walk(dir))
    .map((full) => relative(dir, full).split('\\').join('/'))
    .filter((path) => voice.keep(path))
    .sort();
  const files = [];
  const buffers = [];
  for (const path of paths) {
    const buffer = await readFile(join(dir, path));
    files.push({ path, size: buffer.length });
    buffers.push(buffer);
  }
  const joined = Buffer.concat(buffers);
  const parts = [];
  for (let offset = 0, index = 0; offset < joined.length; offset += PART_SIZE, index++) {
    const relPath = `voices/${voice.id}/part-${String(index).padStart(3, '0')}.bin`;
    parts.push(await writeEntry(relPath, joined.subarray(offset, offset + PART_SIZE)));
  }
  console.log(
    `Voice ${voice.id}: ${String(files.length)} files, ${(joined.length / 1048576).toFixed(1)} MB.`,
  );
  return { id: voice.id, files, bundle: { size: joined.length, parts } };
}

async function main() {
  if (await isUpToDate()) {
    console.log(`public/tts is up to date (sherpa-onnx ${TTS_VERSION}).`);
    return;
  }
  await mkdir(cacheDir, { recursive: true });
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  const runtime = await buildRuntime();
  const voices = [];
  for (const voice of VOICES) {
    voices.push(await buildVoice(voice));
  }
  await rm(join(cacheDir, 'extract'), { recursive: true, force: true });
  const manifest = { version: TTS_VERSION, stamp: STAMP, runtime, voices };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Wrote ${manifestPath}.`);
}

await main();
