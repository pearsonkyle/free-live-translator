// Shared by the model fetch and evaluation scripts.
// Each model is pinned to a Hugging Face commit and the SHA-256 of its files.
const FILES = [
  'config.json',
  'generation_config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'onnx/encoder_model_quantized.onnx',
  'onnx/decoder_model_merged_quantized.onnx',
];

export const MODELS = [
  {
    // Chinese to English: what is heard.
    id: 'Xenova/opus-mt-zh-en',
    revision: '39d480d52a9ea3065a1f117adfe4dbc55de10e6f',
    files: FILES,
    sha256: {
      'config.json': '293d318fce41dbf04114eac45037bb88a32d7c4ee21011a75e24a8b98ca45ad1',
      'generation_config.json': '8dc29fef0fe82109f94ef3c2e6ea6bded3215d357b226c34cf7b4630726766c9',
      'tokenizer.json': 'b306d0301cf280bfd647d7067b5ade2a97b987e6d678df110703c002433643ff',
      'tokenizer_config.json': '08849acc0a539c4749d8665e9d6217735503a97871ccebeea8a762d5fba1acf7',
      'onnx/encoder_model_quantized.onnx':
        '84d5e171b626bc8b6b220d022ac58696e9528c25deeacca62b5cbf4364547a99',
      'onnx/decoder_model_merged_quantized.onnx':
        'c6b7f04ff1ba0fbd1bf6852599b4c0cad6fe512d57cd887f44ef36cf705424cb',
    },
  },
  {
    // English to Chinese: what the user types to show someone.
    id: 'Xenova/opus-mt-en-zh',
    revision: process.env.MT_PROBE_REVISION ?? 'PENDING',
    files: FILES,
    sha256: null,
  },
];

export const MODEL_ID = MODELS[0].id;
export const REVISION = MODELS[0].revision;
