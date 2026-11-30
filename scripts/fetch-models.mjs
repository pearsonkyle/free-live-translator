// Downloads the sherpa-onnx WebAssembly build (SenseVoice + Silero VAD) and
// lays it out under public/sherpa/ for the app to serve from its own origin:
//
//   public/sherpa/manifest.json      sizes + SHA-256 of everything below
//   public/sherpa/*.js, *.wasm       runtime
//   public/sherpa/data/part-NNN.bin  model package split into 20 MiB parts
//
// The parts stay under GitHub's 100 MB and Cloudflare Pages' 25 MiB per-file
// limits. Nothing here is committed to git. Run with: npm run models
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { copyFile, mkdir, open, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// 1.12.20 is the newest release checked whose browser build is single-threaded,
// so it runs without cross-origin isolation (GitHub Pages cannot set COOP/COEP).
// 1.13.2 and later use pthreads and need SharedArrayBuffer.
const VERSION = '1.12.20';
const NAME = `sherpa-onnx-wasm-simd-${VERSION}-vad-asr-zh_en_ja_ko_cantonese-sense_voice_small`;
const TARBALL_URL = `https://github.com/k2-fsa/sherpa-onnx/releases/download/v${VERSION}/${NAME}.tar.bz2`;
const TARBALL_SHA256 = 'b3d47b2dbfef23c09b2fd20dc4eb82b6a07c763c9b0197e92dea736bc981eb5b';
const PART_SIZE = 20 * 1024 * 1024;

const STEM = 'sherpa-onnx-wasm-main-vad-asr';
const RUNTIME_FILES = {
  glue: `${STEM}.js`,
  asr: 'sherpa-onnx-asr.js',
  vad: 'sherpa-onnx-vad.js',
  wasm: `${STEM}.wasm`,
};
const DATA_FILE = `${STEM}.data`;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = join(root, '.cache', 'sherpa');
const outDir = join(root, 'public', 'sherpa');
const manifestPath = join(outDir, 'manifest.json');

async function sha256File(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) {
    hash.update(chunk);
  }
  return hash.digest('hex');
}

async function entryFor(relPath) {
  const full = join(outDir, relPath);
  return { path: relPath, size: (await stat(full)).size, sha256: await sha256File(full) };
}

async function isUpToDate() {
  if (!existsSync(manifestPath)) {
    return false;
  }
  try {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    if (manifest.version !== VERSION) {
      return false;
    }
    const entries = [...Object.values(manifest.files), ...manifest.data.parts];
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

async function ensureTarball() {
  const tarball = join(cacheDir, `${NAME}.tar.bz2`);
  if (existsSync(tarball) && (await sha256File(tarball)) === TARBALL_SHA256) {
    console.log('Using cached download.');
    return tarball;
  }
  console.log(`Downloading ${TARBALL_URL} (about 166 MB)...`);
  execFileSync(
    'curl',
    ['-fL', '--retry', '3', '--silent', '--show-error', '-o', tarball, TARBALL_URL],
    {
      stdio: 'inherit',
    },
  );
  const actual = await sha256File(tarball);
  if (actual !== TARBALL_SHA256) {
    await rm(tarball, { force: true });
    throw new Error(`Checksum mismatch for download: expected ${TARBALL_SHA256}, got ${actual}`);
  }
  return tarball;
}

async function splitData(source) {
  await mkdir(join(outDir, 'data'), { recursive: true });
  const { size } = await stat(source);
  const input = await open(source, 'r');
  const parts = [];
  try {
    const buffer = Buffer.alloc(PART_SIZE);
    for (let offset = 0, index = 0; offset < size; index++) {
      const { bytesRead } = await input.read(buffer, 0, PART_SIZE, offset);
      const relPath = `data/part-${String(index).padStart(3, '0')}.bin`;
      await writeFile(join(outDir, relPath), buffer.subarray(0, bytesRead));
      parts.push(await entryFor(relPath));
      offset += bytesRead;
    }
  } finally {
    await input.close();
  }
  return { size, parts };
}

async function main() {
  if (await isUpToDate()) {
    console.log(`public/sherpa is up to date (sherpa-onnx ${VERSION}).`);
    return;
  }
  await mkdir(cacheDir, { recursive: true });
  const tarball = await ensureTarball();
  const extractDir = join(cacheDir, 'extract');
  await rm(extractDir, { recursive: true, force: true });
  await mkdir(extractDir, { recursive: true });
  execFileSync('tar', ['-xjf', tarball, '-C', extractDir, '--no-same-owner'], { stdio: 'inherit' });
  const srcDir = join(extractDir, NAME);

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  const files = {};
  for (const [key, file] of Object.entries(RUNTIME_FILES)) {
    await copyFile(join(srcDir, file), join(outDir, file));
    files[key] = await entryFor(file);
  }
  const data = await splitData(join(srcDir, DATA_FILE));
  await rm(extractDir, { recursive: true, force: true });

  await writeFile(manifestPath, `${JSON.stringify({ version: VERSION, files, data }, null, 2)}\n`);
  const totalMb = (Object.values(files).reduce((n, f) => n + f.size, data.size) / 1048576).toFixed(
    1,
  );
  console.log(
    `Wrote ${manifestPath}: ${String(data.parts.length)} data parts, ${totalMb} MB total.`,
  );
}

await main();
