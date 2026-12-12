import type { Attachment, MediaKind } from './types';

/**
 * Pictures and sound clips the learner attaches for the model. Each is turned
 * into a format every runtime reads (llama.cpp reads JPEG, PNG and WAV, not
 * HEIC, WebP or a phone's m4a), made small enough to read quickly, and never
 * leaves the device except to the learner's own model.
 */

/** The longest side of a picture sent to the model, in pixels. */
export const MAX_SIDE = 1024;
/** Sound is cut to this many seconds. */
export const MAX_SECONDS = 30;
/** Files bigger than this are refused before reading. */
export const MAX_FILE_BYTES = 40 * 1024 * 1024;

const RATE = 16_000;

export type AttachProblem = 'too-big' | 'unreadable' | 'unsupported';

export class AttachError extends Error {
  constructor(readonly problem: AttachProblem) {
    super(problem);
    this.name = 'AttachError';
  }
}

/** What kind of file this is, if the model can take it. */
export function mediaKindOf(file: Pick<File, 'type' | 'name'>): MediaKind | null {
  if (file.type.startsWith('image/')) {
    return 'image';
  }
  if (file.type.startsWith('audio/') || file.type === 'video/webm') {
    return 'audio';
  }
  if (/\.(jpe?g|png|webp|gif|bmp|heic|avif)$/i.test(file.name)) {
    return 'image';
  }
  if (/\.(wav|mp3|m4a|aac|ogg|oga|opus|flac|weba)$/i.test(file.name)) {
    return 'audio';
  }
  return null;
}

/** Mono samples as a 16-bit PCM WAV file. */
export function encodeWav(samples: Float32Array, rate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (offset: number, value: string): void => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  return buffer;
}

/** Base64 of bytes, in slices so that a long clip does not overflow the stack. */
export function toBase64(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** The size a picture is drawn at: its own, or shrunk so the longest side fits. */
export function fitSize(width: number, height: number, max = MAX_SIDE): [number, number] {
  const scale = Math.min(1, max / Math.max(width, height, 1));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

export interface MediaDeps {
  /** Decodes any sound the browser can play to 16 kHz mono samples. */
  decodeAudio: (file: Blob) => Promise<Float32Array>;
  /** Redraws a picture as a JPEG no bigger than MAX_SIDE. */
  toJpeg: (file: Blob) => Promise<ArrayBuffer>;
}

async function browserDecodeAudio(file: Blob): Promise<Float32Array> {
  const { decodeAudio } = await import('../features/clips/media/decode');
  return decodeAudio(file);
}

async function browserToJpeg(file: Blob): Promise<ArrayBuffer> {
  const bitmap = await createImageBitmap(file);
  const [width, height] = fitSize(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('no canvas');
  }
  // A white page under transparent pictures, which JPEG cannot keep.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.88);
  });
  if (!blob) {
    throw new Error('no jpeg');
  }
  return blob.arrayBuffer();
}

export const BROWSER_MEDIA: MediaDeps = {
  decodeAudio: browserDecodeAudio,
  toJpeg: browserToJpeg,
};

/** Reads a file the learner picked and prepares it for a model that takes `allowed`. */
export async function prepareAttachment(
  file: File,
  allowed: readonly MediaKind[],
  deps: MediaDeps = BROWSER_MEDIA,
): Promise<Attachment> {
  const kind = mediaKindOf(file);
  if (!kind || !allowed.includes(kind)) {
    throw new AttachError('unsupported');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new AttachError('too-big');
  }
  try {
    if (kind === 'image') {
      return { kind, mime: 'image/jpeg', data: await deps.toJpeg(file), name: file.name };
    }
    const samples = await deps.decodeAudio(file);
    const kept = samples.subarray(0, MAX_SECONDS * RATE);
    if (kept.length === 0) {
      throw new Error('silent');
    }
    return {
      kind,
      mime: 'audio/wav',
      data: encodeWav(kept, RATE),
      name: file.name,
      seconds: Math.round((kept.length / RATE) * 10) / 10,
    };
  } catch {
    throw new AttachError('unreadable');
  }
}

/** Roughly how many tokens the model spends reading an attachment. */
export function attachmentTokens(attachment: Attachment): number {
  return attachment.kind === 'image' ? 300 : Math.ceil((attachment.seconds ?? 10) * 25);
}
