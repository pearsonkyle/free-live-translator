import { describe, expect, it } from 'vitest';
import { buildConfig, loadTtsVoice, voicePath } from '../../src/tts/sherpaTts';

/**
 * Stand-ins for the upstream scripts: the glue fills in a file system and
 * starts the runtime; the API records the config and makes speech.
 */
const GLUE = `
  const fs = {};
  Module.files = fs;
  Module.HEAPU8 = new Uint8Array(64);
  Module.FS_createPath = (parent, path) => { Module.paths = (Module.paths || []).concat(path); };
  Module.FS_createDataFile = (dir, name, data) => { fs[dir + '/' + name] = data; };
  Module.FS_unlink = (path) => { delete fs[path]; };
  globalThis.__ttsModule = Module;
  setTimeout(() => Module.onRuntimeInitialized(), 0);
`;
const API = `
  function createOfflineTts(Module, config) {
    globalThis.__ttsConfig = config;
    return {
      sampleRate: globalThis.__ttsRate,
      generate: (c) => ({ samples: new Float32Array(c.text.length), sampleRate: globalThis.__ttsRate }),
      free: () => { globalThis.__ttsFreed = true; },
    };
  }
`;

const g = globalThis as unknown as {
  __ttsModule: { files: Record<string, Uint8Array>; paths: string[] };
  __ttsConfig: Record<string, unknown>;
  __ttsRate: number;
  __ttsFreed?: boolean;
};

describe('buildConfig', () => {
  it('points every file at the voice directory', () => {
    const config = buildConfig('yue-xiaomai', {
      model: 'm.onnx',
      tokens: 'tokens.txt',
      lexicon: 'lexicon.txt',
      ruleFsts: 'a.fst,b.fst',
    }) as {
      offlineTtsModelConfig: { offlineTtsVitsModelConfig: Record<string, unknown> };
      ruleFsts: string;
    };
    expect(config.offlineTtsModelConfig.offlineTtsVitsModelConfig).toMatchObject({
      model: '/voices/yue-xiaomai/m.onnx',
      lexicon: '/voices/yue-xiaomai/lexicon.txt',
      tokens: '/voices/yue-xiaomai/tokens.txt',
      dataDir: '',
    });
    expect(config.ruleFsts).toBe('/voices/yue-xiaomai/a.fst,/voices/yue-xiaomai/b.fst');
    expect(voicePath('en-ryan', 'espeak-ng-data/en_dict')).toBe(
      '/voices/en-ryan/espeak-ng-data/en_dict',
    );
  });
});

describe('loadTtsVoice', () => {
  const files = [
    { path: 'model.onnx', size: 3 },
    { path: 'espeak-ng-data/lang/gmw/en', size: 2 },
  ];
  const bundle = new Uint8Array([1, 2, 3, 4, 5]).buffer;
  const vits = { model: 'model.onnx', tokens: 'tokens.txt', dataDir: 'espeak-ng-data' };

  it('splits the bundle into files, loads the voice and drops the model file', async () => {
    g.__ttsRate = 22050;
    const voice = await loadTtsVoice(
      { glue: GLUE, api: API, wasm: new ArrayBuffer(8) },
      'en-ryan',
      files,
      bundle,
      vits,
    );
    const fs = g.__ttsModule.files;
    expect(Object.keys(fs)).toEqual(['/voices/en-ryan/espeak-ng-data/lang/gmw/en']);
    expect(Array.from(fs['/voices/en-ryan/espeak-ng-data/lang/gmw/en'] ?? [])).toEqual([4, 5]);
    expect(g.__ttsModule.paths).toContain('voices/en-ryan/espeak-ng-data/lang/gmw');
    expect(voice.sampleRate).toBe(22050);
    expect(voice.generate('hello', 1).samples).toHaveLength(5);
    // Other speeds stretch the clip rather than lean on the voice's own speed.
    expect(voice.generate('helloworld', 0.5).samples).toHaveLength(20);
    expect(voice.heapBytes()).toBe(64);
    voice.free();
    expect(g.__ttsFreed).toBe(true);
  });

  it('fills silent Cantonese entries without replacing supplied readings', async () => {
    g.__ttsRate = 22050;
    const lexicon = new TextEncoder().encode('張 \n錢 \n還 original\n');
    const voice = await loadTtsVoice(
      { glue: GLUE, api: API, wasm: new ArrayBuffer(8) },
      'yue-xiaomai',
      [{ path: 'lexicon.txt', size: lexicon.length }],
      lexicon.buffer,
      vits,
    );
    const file = g.__ttsModule.files['/voices/yue-xiaomai/lexicon.txt'];
    expect(new TextDecoder().decode(file)).toBe('張 ʦ œ ː ŋ ˥\n錢 ʦ ʰ i ː n ˧ ˥\n還 original\n');
    voice.free();
  });

  it('fails clearly when the model does not load', async () => {
    g.__ttsRate = 0;
    await expect(
      loadTtsVoice(
        { glue: GLUE, api: API, wasm: new ArrayBuffer(8) },
        'en-ryan',
        files,
        bundle,
        vits,
      ),
    ).rejects.toThrow(/could not be loaded/);
  });
});
