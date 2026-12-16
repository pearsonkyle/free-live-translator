// Text to speech: the sherpa-onnx runtime and the voices offered for download.
// Every download is pinned by SHA-256. Shared by scripts/fetch-tts.mjs and the
// benchmark notes in docs/tts.md.

export const TTS_VERSION = '1.12.20';
const RELEASES = 'https://github.com/k2-fsa/sherpa-onnx/releases/download';

/**
 * The browser build only ships with a voice baked in. All of them share one
 * WebAssembly binary, so any will do for the runtime; its bundled voice is
 * dropped and voices are added at run time instead.
 */
export const RUNTIME = {
  name: `sherpa-onnx-wasm-simd-${TTS_VERSION}-vits-piper-en_US-libritts_r-medium`,
  url: `${RELEASES}/v${TTS_VERSION}/sherpa-onnx-wasm-simd-${TTS_VERSION}-vits-piper-en_US-libritts_r-medium.tar.bz2`,
  sha256: 'f73403116a7f0136d68a65f15b7e0be42b907f51fb48b23f0171fe152d339762',
};

/** espeak-ng data a voice needs: the shared phoneme tables plus one language. */
function espeakFiles(dict, langDir) {
  return (path) =>
    !path.startsWith('espeak-ng-data/') ||
    /^espeak-ng-data\/(phondata|phonindex|phontab|intonations)$/.test(path) ||
    path === `espeak-ng-data/${dict}` ||
    path.startsWith(`espeak-ng-data/lang/${langDir}`);
}

/**
 * `keep` picks the files of the release archive the voice needs, by path
 * inside its top directory. The app's voice catalogue (src/tts/voices.ts)
 * says how each voice is configured; the ids must match.
 */
export const VOICES = [
  {
    id: 'zh-cast',
    url: `${RELEASES}/tts-models/vits-icefall-zh-aishell3.tar.bz2`,
    sha256: 'ab468db3a3308cdd861495e0db2f25d79418a0c00639f74944c7cdf5dd8c6ec1',
    keep: (path) =>
      [
        'model.onnx',
        'tokens.txt',
        'lexicon.txt',
        'number.fst',
        'date.fst',
        'phone.fst',
        'new_heteronym.fst',
      ].includes(path),
  },
  {
    id: 'en-lessac',
    url: `${RELEASES}/tts-models/vits-piper-en_US-lessac-medium-int8.tar.bz2`,
    sha256: 'f1c6d0295cf16087b05f80fdca5b44daca5cd78e2c425d419a42ba34929805f9',
    keep: (path) =>
      ['en_US-lessac-medium.onnx', 'tokens.txt'].includes(path) ||
      (path.startsWith('espeak-ng-data/') && espeakFiles('en_dict', 'gmw/en')(path)),
  },
  {
    id: 'en-ryan',
    url: `${RELEASES}/tts-models/vits-piper-en_US-ryan-medium-int8.tar.bz2`,
    sha256: '376eb489d42e98cb49f0e13a633e8d88580bd247ed8aacc298a733210404f771',
    keep: (path) =>
      ['en_US-ryan-medium.onnx', 'tokens.txt'].includes(path) ||
      (path.startsWith('espeak-ng-data/') && espeakFiles('en_dict', 'gmw/en')(path)),
  },
  {
    id: 'zh-huayan',
    url: `${RELEASES}/tts-models/vits-piper-zh_CN-huayan-medium.tar.bz2`,
    sha256: 'dbdfec42b91d9cee31cce9ff4b3e9c305eb6fbf60546d071f7e46273554cce6b',
    keep: (path) =>
      ['zh_CN-huayan-medium.onnx', 'tokens.txt'].includes(path) ||
      (path.startsWith('espeak-ng-data/') && espeakFiles('cmn_dict', 'sit/cmn')(path)),
  },
  {
    id: 'yue-xiaomai',
    url: `${RELEASES}/tts-models/vits-cantonese-hf-xiaomaiiwn.tar.bz2`,
    sha256: 'bf3013cd4be34f531b7e514e708d835584dd60c9ad6eaf467ac1402005c04e46',
    keep: (path) =>
      ['vits-cantonese-hf-xiaomaiiwn.onnx', 'lexicon.txt', 'tokens.txt', 'rule.fst'].includes(path),
  },
];
