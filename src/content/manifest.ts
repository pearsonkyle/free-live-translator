import { z } from 'zod';

/** Written by scripts/build-content.mjs; describes every content file and its hash. */

const file = z.object({
  path: z.string().regex(/^[A-Za-z0-9_-][A-Za-z0-9._/-]*$/),
  size: z.number().int().nonnegative(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});
const wordFile = file.extend({ count: z.number().int().nonnegative() });

export const contentManifestSchema = z.object({
  format: z.literal(1),
  core: z.object({
    words: z.array(wordFile),
    chars: file,
    pictures: file,
    strokes: z.object({ buckets: z.number().int().positive(), files: z.array(file) }),
  }),
  packs: z.object({
    dictionary: z.object({ size: z.number(), words: z.array(wordFile) }),
    strokes: z.object({
      size: z.number(),
      buckets: z.number().int().positive(),
      files: z.array(file),
    }),
  }),
});

export type ContentManifest = z.infer<typeof contentManifestSchema>;
export type ContentFile = z.infer<typeof file>;
export type PackId = keyof ContentManifest['packs'];
export const PACK_IDS: readonly PackId[] = ['dictionary', 'strokes'];

export function packFiles(manifest: ContentManifest, id: PackId): ContentFile[] {
  return id === 'dictionary' ? manifest.packs.dictionary.words : manifest.packs.strokes.files;
}

export function parseContentManifest(value: unknown): ContentManifest {
  return contentManifestSchema.parse(value);
}
