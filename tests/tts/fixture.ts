import type { TtsManifest } from '../../src/tts/manifest';

const HASH = 'a'.repeat(64);

function voice(id: string, sizes: number[]): unknown {
  const total = sizes.reduce((n, s) => n + s, 0);
  return {
    id,
    files: sizes.map((size, i) => ({
      path: i === 0 ? 'model.onnx' : `espeak-ng-data/f${String(i)}`,
      size,
    })),
    bundle: {
      size: total,
      parts: [{ path: `voices/${id}/part-000.bin`, size: total, sha256: HASH }],
    },
  };
}

/** A manifest as scripts/fetch-tts.mjs writes it, with made-up sizes. */
export function manifestJson(): Record<string, unknown> {
  return {
    version: '1.12.20',
    stamp: 'x',
    runtime: {
      glue: { path: 'runtime/sherpa-onnx-wasm-main-tts.js', size: 100, sha256: HASH },
      api: { path: 'runtime/sherpa-onnx-tts.js', size: 50, sha256: HASH },
      wasm: { path: 'runtime/sherpa-onnx-wasm-main-tts.wasm', size: 12 * 1048576, sha256: HASH },
    },
    voices: [
      voice('zh-huayan', [62 * 1048576, 1000]),
      voice('yue-xiaomai', [109 * 1048576, 10]),
      voice('en-lessac', [18 * 1048576, 1000]),
      voice('en-ryan', [18 * 1048576, 1000]),
    ],
  };
}

export type { TtsManifest };
