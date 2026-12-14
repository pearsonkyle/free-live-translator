/**
 * A tiny word sounds pack: two "MP3" files whose bytes are just numbers, so a
 * test can tell which clip was read.
 */
export const SOUND_FILES = [new Uint8Array([1, 2, 3, 4, 5, 6, 7]), new Uint8Array([9, 8, 7, 6, 5])];

export const SOUNDS_INDEX = {
  format: 1,
  voice: { name: 'Test voice', speed: 0.9, licence: 'test' },
  sampleRate: 22050,
  files: ['clips-0.bin', 'clips-1.bin'],
  main: { 你好: 'ni3 hao3', 好: 'hao3', 行: 'xing2', 绿色: 'lu:4 se4', 綠色: 'lu:4 se4' },
  clips: {
    '你好|ni3 hao3': [0, 0, 4, 600],
    '|ni2': [0, 4, 3, 300],
    '|hao3': [1, 0, 2, 300],
    '好|hao3': [1, 0, 2, 300],
    '行|xing2': [1, 2, 1, 300],
    '|hang2': [1, 3, 2, 300],
    '绿色|lu:4 se4': [1, 0, 5, 500],
    '綠色|lu:4 se4': [1, 0, 5, 500],
  },
};
