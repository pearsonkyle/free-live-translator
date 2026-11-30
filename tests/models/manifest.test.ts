import { describe, expect, it } from 'vitest';
import { parseManifest } from '../../src/models/manifest';

const sha = 'a'.repeat(64);
const file = (path: string, size = 10) => ({ path, size, sha256: sha });
const valid = {
  version: '1.12.20',
  files: {
    glue: file('glue.js'),
    asr: file('asr.js'),
    vad: file('vad.js'),
    wasm: file('main.wasm'),
  },
  data: { size: 30, parts: [file('data/part-000.bin', 20), file('data/part-001.bin', 10)] },
};

describe('parseManifest', () => {
  it('accepts a valid manifest', () => {
    expect(parseManifest(valid)).toEqual(valid);
  });

  it('rejects when part sizes do not add up to the total', () => {
    expect(() => parseManifest({ ...valid, data: { ...valid.data, size: 31 } })).toThrow(/size/i);
  });

  it.each(['../secret', '/abs/path', 'https://evil.example/x', 'a\\b', ''])(
    'rejects unsafe path %s',
    (path) => {
      expect(() =>
        parseManifest({ ...valid, files: { ...valid.files, wasm: file(path) } }),
      ).toThrow();
    },
  );

  it('rejects bad hashes, sizes and shapes', () => {
    expect(() =>
      parseManifest({
        ...valid,
        files: { ...valid.files, glue: { ...file('g.js'), sha256: 'xyz' } },
      }),
    ).toThrow();
    expect(() =>
      parseManifest({ ...valid, files: { ...valid.files, glue: file('g.js', -1) } }),
    ).toThrow();
    expect(() => parseManifest({ ...valid, data: { size: 0, parts: [] } })).toThrow();
    expect(() => parseManifest(null)).toThrow();
    expect(() => parseManifest({ version: 1 })).toThrow();
  });
});
