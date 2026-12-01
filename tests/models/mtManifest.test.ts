import { describe, expect, it } from 'vitest';
import { parseMtManifest } from '../../src/models/mtManifest';

const sha = 'b'.repeat(64);
const part = (path: string, size: number) => ({ path, size, sha256: sha });
const valid = {
  model: 'Xenova/opus-mt-zh-en',
  revision: '39d480d52a9ea3065a1f117adfe4dbc55de10e6f',
  ort: '1.31.0-dev.20260914-8d85527a0',
  files: [
    { ...part('ort/ort.wasm', 10), parts: [part('ort/ort.wasm', 10)] },
    {
      ...part('models/Xenova/opus-mt-zh-en/onnx/enc.onnx', 30),
      parts: [
        part('models/Xenova/opus-mt-zh-en/onnx/enc.onnx.part000', 20),
        part('models/Xenova/opus-mt-zh-en/onnx/enc.onnx.part001', 10),
      ],
    },
  ],
};

describe('parseMtManifest', () => {
  it('accepts a valid manifest', () => {
    expect(parseMtManifest(valid)).toEqual(valid);
  });

  it('rejects files whose parts do not add up', () => {
    const bad = structuredClone(valid);
    const file = bad.files[1];
    if (file) file.size = 31;
    expect(() => parseMtManifest(bad)).toThrow(/size/i);
  });

  it.each(['../x', '/abs', 'https://evil.example/m', ''])('rejects unsafe path %s', (path) => {
    const bad = structuredClone(valid);
    const file = bad.files[0];
    if (file) file.parts = [part(path, 10)];
    expect(() => parseMtManifest(bad)).toThrow();
  });

  it('rejects bad model ids and shapes', () => {
    expect(() => parseMtManifest({ ...valid, model: '../../etc' })).toThrow();
    expect(() => parseMtManifest({ ...valid, files: [] })).toThrow();
    expect(() =>
      parseMtManifest({ ...valid, files: [{ path: 'a', size: 1, sha256: sha }] }),
    ).toThrow();
    expect(() => parseMtManifest(null)).toThrow();
  });
});
