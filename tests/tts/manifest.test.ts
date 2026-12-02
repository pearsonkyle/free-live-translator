import { describe, expect, it } from 'vitest';
import { parseTtsManifest, runtimeBytes, voiceDownloadBytes } from '../../src/tts/manifest';
import { manifestJson } from './fixture';

describe('parseTtsManifest', () => {
  it('accepts the manifest the build script writes', () => {
    const manifest = parseTtsManifest(manifestJson());
    expect(manifest.voices.map((v) => v.id)).toEqual([
      'zh-huayan',
      'yue-xiaomai',
      'en-lessac',
      'en-ryan',
    ]);
    expect(manifest.voices[0]?.files[1]?.path).toBe('espeak-ng-data/f1');
    expect(runtimeBytes(manifest)).toBe(150 + 12 * 1048576);
    expect(voiceDownloadBytes(manifest, 'en-ryan')).toBe(18 * 1048576 + 1000);
    expect(voiceDownloadBytes(manifest, 'nope')).toBe(0);
  });

  it('rejects paths that leave the voice directory', () => {
    for (const path of ['../model.onnx', '/etc/passwd', 'a/../../b', 'a//b']) {
      const json = manifestJson();
      const voices = json['voices'] as { files: { path: string }[] }[];
      const first = voices[0]?.files[0];
      if (first) {
        first.path = path;
      }
      expect(() => parseTtsManifest(json)).toThrow(/unsafe path/);
    }
  });

  it('rejects sizes that do not add up', () => {
    const json = manifestJson();
    const voices = json['voices'] as { files: { size: number }[] }[];
    const first = voices[0]?.files[0];
    if (first) {
      first.size += 1;
    }
    expect(() => parseTtsManifest(json)).toThrow(/do not add up/);
  });

  it('rejects bad ids, duplicate ids and a bad runtime entry', () => {
    const badId = manifestJson();
    const [first] = badId['voices'] as { id: string }[];
    if (first) {
      first.id = 'Huayan!';
    }
    expect(() => parseTtsManifest(badId)).toThrow(/invalid id/);

    const dup = manifestJson();
    const voices = dup['voices'] as unknown[];
    voices.push(voices[0]);
    expect(() => parseTtsManifest(dup)).toThrow(/duplicate/);

    const runtime = manifestJson();
    (runtime['runtime'] as Record<string, unknown>)['wasm'] = {
      path: 'x.wasm',
      size: 1,
      sha256: 'z',
    };
    expect(() => parseTtsManifest(runtime)).toThrow(/sha256/);

    expect(() => parseTtsManifest(null)).toThrow(/wrong shape/);
  });
});
