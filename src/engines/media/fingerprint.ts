/**
 * Recognises a file opened again without reading all of it: a hash of its
 * size and its first and last 64 KB. Transcripts are kept under it.
 */

const EDGE = 64 * 1024;

export async function fingerprint(
  file: Blob,
  subtle: SubtleCrypto = globalThis.crypto.subtle,
): Promise<string> {
  const head = new Uint8Array(await file.slice(0, EDGE).arrayBuffer());
  const tail =
    file.size > EDGE
      ? new Uint8Array(await file.slice(Math.max(EDGE, file.size - EDGE)).arrayBuffer())
      : new Uint8Array(0);
  const size = new TextEncoder().encode(`${String(file.size)}:`);
  const all = new Uint8Array(size.length + head.length + tail.length);
  all.set(size, 0);
  all.set(head, size.length);
  all.set(tail, size.length + head.length);
  const digest = new Uint8Array(await subtle.digest('SHA-256', all));
  return Array.from(digest.subarray(0, 12), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
