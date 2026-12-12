#!/usr/bin/env node
/**
 * Benchmarks language models on the assistant's tasks (tests/ai/bench.live.test.ts):
 * the same prompt, tools and loop as the app, scored on whether each task got done.
 *
 * Every GGUF file in a folder, each started in llama.cpp's llama-server:
 *   node scripts/ai-bench.mjs --models ~/models --server ~/llama.cpp/build/bin/llama-server
 *
 * A server that is already running (LM Studio, Ollama, llama-server):
 *   node scripts/ai-bench.mjs --url http://192.168.1.68:1234/v1 --model qwen3-4b
 *
 * Options: --only <text,text> (files whose name contains one of them), --sets app,mcp,
 * --context 8192, --threads 4, --out <folder> (JSON per model and summary.md),
 * --thinking (let Qwen-style models think first).
 */
import { spawn } from 'node:child_process';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index > 0 ? (process.argv[index + 1] ?? fallback) : fallback;
}
const flag = (name) => process.argv.includes(`--${name}`);

const modelsDir = option('models', '');
const server = option('server', 'llama-server');
const url = option('url', '');
const model = option('model', '');
const only = option('only', '');
const sets = option('sets', 'app,mcp');
const context = option('context', '8192');
const threads = option('threads', '4');
const outDir = resolve(option('out', 'ai-bench-results'));
const thinking = flag('thinking');

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function waitForHealth(base, child) {
  for (let i = 0; i < 300; i += 1) {
    if (child.exitCode !== null) {
      throw new Error(`llama-server exited with ${String(child.exitCode)}`);
    }
    try {
      const response = await fetch(`${base}/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // Not listening yet.
    }
    await sleep(1000);
  }
  throw new Error('llama-server did not become ready');
}

function runBench(env) {
  return new Promise((done) => {
    const child = spawn(
      process.platform === 'win32' ? 'npx.cmd' : 'npx',
      ['vitest', 'run', 'tests/ai/bench.live.test.ts', '--reporter=dot'],
      { env: { ...process.env, ...env }, stdio: ['ignore', 'inherit', 'inherit'] },
    );
    child.on('exit', (code) => done(code));
  });
}

async function benchOne(label, base, extraEnv = {}) {
  const out = join(outDir, `${label.replace(/[^\w.-]+/g, '_')}.json`);
  const started = Date.now();
  await runBench({
    AI_BENCH_URL: base,
    AI_BENCH_LABEL: label,
    AI_BENCH_OUT: out,
    AI_BENCH_CONTEXT: context,
    AI_BENCH_SETS: sets,
    AI_BENCH_THINKING: thinking ? '1' : '0',
    ...extraEnv,
  });
  console.log(`${label}: ${((Date.now() - started) / 1000).toFixed(0)} s`);
  return out;
}

async function benchFile(file, port) {
  const base = `http://127.0.0.1:${String(port)}`;
  const args = ['-m', file, '--port', String(port), '--host', '127.0.0.1', '--jinja'];
  args.push('-c', context, '-t', threads, '--no-webui');
  const child = spawn(server, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let log = '';
  child.stderr.on('data', (chunk) => {
    log = (log + String(chunk)).slice(-4000);
  });
  try {
    await waitForHealth(base, child);
    return await benchOne(basename(file, '.gguf'), `${base}/v1`);
  } catch (error) {
    console.error(`${basename(file)}: ${String(error)}\n${log}`);
    return null;
  } finally {
    child.kill('SIGTERM');
    await new Promise((done) => {
      if (child.exitCode !== null) done();
      else child.on('exit', done);
    });
  }
}

function summarise(results) {
  const lines = [
    '| Model | Set | Tasks done | Right first tool | Bad calls | Wrong readings | Not-a-word or made-up Chinese | Unsupported numbers | Median s/task | Tokens/s |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const { label, rows } of results) {
    for (const set of sets.split(',')) {
      const mine = rows.filter((row) => row.set === set);
      if (mine.length === 0) continue;
      const times = mine.map((row) => row.ms).sort((a, b) => a - b);
      const median = times[Math.floor(times.length / 2)] / 1000;
      const tokens = mine.reduce((sum, row) => sum + row.completionTokens, 0);
      const seconds = mine.reduce((sum, row) => sum + row.ms, 0) / 1000;
      const unknown = new Set(
        mine.flatMap((row) => [...(row.notWords ?? []), ...(row.guesses ?? [])]),
      );
      const slips = mine.reduce((sum, row) => sum + (row.readingSlips ?? []).length, 0);
      const numbers = mine.reduce((sum, row) => sum + (row.numbers ?? []).length, 0);
      lines.push(
        `| ${label} | ${set} | ${String(mine.filter((row) => row.pass).length)}/${String(mine.length)} | ${String(mine.filter((row) => row.firstToolRight).length)}/${String(mine.length)} | ${String(mine.reduce((sum, row) => sum + row.badCalls, 0))} | ${String(slips)} | ${unknown.size ? [...unknown].join(' ') : '–'} | ${String(numbers)} | ${median.toFixed(1)} | ${(tokens / Math.max(1, seconds)).toFixed(1)} |`,
      );
    }
  }
  const failures = ['', '### Tasks not done', ''];
  for (const { label, rows } of results) {
    const failed = rows.filter((row) => !row.pass);
    if (failed.length) {
      failures.push(
        `- **${label}**: ${failed.map((row) => `${row.set}/${row.task}${row.firstTool ? ` (${row.firstTool})` : ''}`).join(', ')}`,
      );
    }
  }
  return `${lines.join('\n')}\n${failures.join('\n')}\n`;
}

await mkdir(outDir, { recursive: true });
const outputs = [];
if (url) {
  outputs.push(await benchOne(model || url, url.replace(/\/+$/, ''), { AI_BENCH_MODEL: model }));
} else {
  if (!modelsDir) {
    console.error('Give --models <folder of .gguf files> or --url <server>.');
    process.exit(2);
  }
  const files = (await readdir(modelsDir))
    .filter(
      (name) =>
        name.endsWith('.gguf') &&
        !name.startsWith('mmproj') &&
        only.split(',').some((part) => name.includes(part)),
    )
    .sort();
  let port = 8180;
  for (const name of files) {
    outputs.push(await benchFile(join(modelsDir, name), port));
    port += 1;
  }
}
const results = [];
for (const out of outputs.filter(Boolean)) {
  try {
    results.push(JSON.parse(await readFile(out, 'utf8')));
  } catch {
    // That model failed to run; its error was printed.
  }
}
const summary = summarise(results);
await writeFile(join(outDir, 'summary.md'), summary);
console.log(`\n${summary}`);
