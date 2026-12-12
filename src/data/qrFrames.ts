/**
 * Moving a backup between two devices as a loop of QR codes, with no network.
 * The bytes are cut into frames of plain QR "alphanumeric" text (Base45,
 * RFC 9285), which packs more into each code than bytes or Base64 would:
 *
 *   LT1:<transfer id>:<index>/<count>:<CRC-32 of the chunk>:<Base45 chunk>
 *
 * Frames can be read in any order, more than once, and a damaged frame is
 * skipped and read again on the next loop.
 */

export const FRAME_PREFIX = 'LT1';
/** Bytes per frame: about 1 KB of Base45 text, a QR code a phone reads from a screen. */
export const FRAME_BYTES = 700;

const BASE45 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
const BASE45_VALUES = new Map(Array.from(BASE45).map((char, i) => [char, i]));

export function base45Encode(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const value = (bytes[i] ?? 0) * 256 + (bytes[i + 1] ?? 0);
    const c = value % 45;
    const d = Math.floor(value / 45) % 45;
    const e = Math.floor(value / 2025);
    out += (BASE45[c] ?? '') + (BASE45[d] ?? '') + (BASE45[e] ?? '');
  }
  if (bytes.length % 2 === 1) {
    const value = bytes[bytes.length - 1] ?? 0;
    out += (BASE45[value % 45] ?? '') + (BASE45[Math.floor(value / 45)] ?? '');
  }
  return out;
}

export function base45Decode(text: string): Uint8Array {
  const values = Array.from(text, (char) => {
    const value = BASE45_VALUES.get(char);
    if (value === undefined) {
      throw new Error('Not Base45 text');
    }
    return value;
  });
  if (values.length % 3 === 1) {
    throw new Error('Base45 text has a stray character');
  }
  const out: number[] = [];
  for (let i = 0; i < values.length; i += 3) {
    const c = values[i] ?? 0;
    const d = values[i + 1] ?? 0;
    if (i + 2 < values.length) {
      const value = c + d * 45 + (values[i + 2] ?? 0) * 2025;
      if (value > 0xffff) {
        throw new Error('Base45 value out of range');
      }
      out.push(value >> 8, value & 0xff);
    } else {
      const value = c + d * 45;
      if (value > 0xff) {
        throw new Error('Base45 value out of range');
      }
      out.push(value);
    }
  }
  return new Uint8Array(out);
}

let crcTable: Uint32Array | null = null;

export function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = (crcTable[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function hex(value: number): string {
  return value.toString(16).toUpperCase().padStart(8, '0');
}

/** A short random id in QR alphanumeric characters, so a new transfer is told apart from an old one. */
export function transferId(random: () => number = Math.random): string {
  let id = '';
  for (let i = 0; i < 5; i += 1) {
    id += BASE45[Math.floor(random() * 36)] ?? '0';
  }
  return id;
}

/** Cuts bytes into frame texts. */
export function makeFrames(bytes: Uint8Array, id: string, frameBytes = FRAME_BYTES): string[] {
  const count = Math.max(1, Math.ceil(bytes.length / frameBytes));
  const frames: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const chunk = bytes.subarray(i * frameBytes, (i + 1) * frameBytes);
    frames.push(
      `${FRAME_PREFIX}:${id}:${String(i + 1)}/${String(count)}:${hex(crc32(chunk))}:${base45Encode(chunk)}`,
    );
  }
  return frames;
}

export interface Frame {
  id: string;
  index: number;
  count: number;
  bytes: Uint8Array;
}

const FRAME_PATTERN = /^LT1:([0-9A-Z]{1,12}):(\d{1,5})\/(\d{1,5}):([0-9A-F]{8}):(.*)$/;

/** Reads one frame text; null if it is not one of ours or is damaged. */
export function parseFrame(text: string): Frame | null {
  // No trimming: a Base45 chunk may end in a space.
  const match = FRAME_PATTERN.exec(text);
  if (!match) {
    return null;
  }
  const [, id = '', indexText = '', countText = '', crcText = '', data = ''] = match;
  const index = Number(indexText);
  const count = Number(countText);
  if (count < 1 || index < 1 || index > count) {
    return null;
  }
  let bytes: Uint8Array;
  try {
    bytes = base45Decode(data);
  } catch {
    return null;
  }
  if (hex(crc32(bytes)) !== crcText) {
    return null;
  }
  return { id, index, count, bytes };
}

export interface Collected {
  /** "new": a frame not seen before; "repeat": already had it; "ignored": not a frame or damaged. */
  result: 'new' | 'repeat' | 'ignored';
  received: number;
  total: number;
  /** 1-based numbers of the frames still missing. */
  missing: number[];
  done: boolean;
}

/** Gathers frames as the camera reads them, in any order. */
export class FrameCollector {
  private id: string | null = null;
  private count = 0;
  private readonly chunks = new Map<number, Uint8Array>();

  add(text: string): Collected {
    const frame = parseFrame(text);
    if (!frame) {
      return this.status('ignored');
    }
    if (frame.id !== this.id || frame.count !== this.count) {
      // A different transfer started (or the sender restarted): begin again.
      this.id = frame.id;
      this.count = frame.count;
      this.chunks.clear();
    }
    if (this.chunks.has(frame.index)) {
      return this.status('repeat');
    }
    this.chunks.set(frame.index, frame.bytes);
    return this.status('new');
  }

  status(result: Collected['result'] = 'repeat'): Collected {
    const missing: number[] = [];
    for (let i = 1; i <= this.count; i += 1) {
      if (!this.chunks.has(i)) {
        missing.push(i);
      }
    }
    return {
      result,
      received: this.chunks.size,
      total: this.count,
      missing,
      done: this.count > 0 && missing.length === 0,
    };
  }

  /** The whole transfer, once every frame is in. */
  bytes(): Uint8Array | null {
    if (!this.status().done) {
      return null;
    }
    const parts = Array.from({ length: this.count }, (_, i) => this.chunks.get(i + 1));
    const length = parts.reduce((sum, part) => sum + (part?.length ?? 0), 0);
    const out = new Uint8Array(length);
    let offset = 0;
    for (const part of parts) {
      if (part) {
        out.set(part, offset);
        offset += part.length;
      }
    }
    return out;
  }
}
