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
    /** Look-alikes for common characters (absent in builds before 0.23). */
    shapes: z.object({ index: file, data: file }).optional(),
  }),
  packs: z.object({
    dictionary: z.object({ size: z.number(), words: z.array(wordFile) }),
    strokes: z.object({
      size: z.number(),
      buckets: z.number().int().positive(),
      files: z.array(file),
    }),
    lookalikes: z.object({ size: z.number(), files: z.array(file) }).optional(),
    /** Recorded word and syllable sounds (absent in builds before 0.32). */
    sounds: z
      .object({ size: z.number(), index: file, files: z.array(file), clips: z.number() })
      .optional(),
  }),
});

export type ContentManifest = z.infer<typeof contentManifestSchema>;
export type ContentFile = z.infer<typeof file>;
export type PackId = keyof ContentManifest['packs'];
export const PACK_IDS: readonly PackId[] = ['sounds', 'dictionary', 'strokes', 'lookalikes'];

export function packFiles(manifest: ContentManifest, id: PackId): ContentFile[] {
  switch (id) {
    case 'dictionary':
      return manifest.packs.dictionary.words;
    case 'strokes':
      return manifest.packs.strokes.files;
    case 'lookalikes':
      return manifest.packs.lookalikes?.files ?? [];
    case 'sounds': {
      const sounds = manifest.packs.sounds;
      return sounds ? [sounds.index, ...sounds.files] : [];
    }
  }
}

/** The packs this build offers (older builds lack the newer packs). */
export function availablePacks(manifest: ContentManifest): PackId[] {
  return PACK_IDS.filter((id) => packFiles(manifest, id).length > 0);
}

export function parseContentManifest(value: unknown): ContentManifest {
  return contentManifestSchema.parse(value);
}
