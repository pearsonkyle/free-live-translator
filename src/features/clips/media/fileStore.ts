/**
 * The learner's own media files. Ones just opened are held in memory for
 * this visit; ones the learner chose to keep go to the origin private file
 * system, which only this site can read. Nothing is uploaded.
 */

export interface FileStore {
  /** True if the file was kept (false where the browser cannot). */
  save: (id: string, file: Blob) => Promise<boolean>;
  load: (id: string) => Promise<Blob | null>;
  remove: (id: string) => Promise<void>;
}

const DIRECTORY = 'media';

async function mediaDirectory(): Promise<FileSystemDirectoryHandle | null> {
  const storage: StorageManager | undefined =
    typeof navigator === 'undefined' ? undefined : navigator.storage;
  if (!storage || typeof storage.getDirectory !== 'function') {
    return null;
  }
  const root = await storage.getDirectory();
  return root.getDirectoryHandle(DIRECTORY, { create: true });
}

export const opfsStore: FileStore = {
  save: async (id, file) => {
    try {
      const directory = await mediaDirectory();
      if (!directory) {
        return false;
      }
      const handle = await directory.getFileHandle(id, { create: true });
      if (typeof handle.createWritable !== 'function') {
        await directory.removeEntry(id);
        return false;
      }
      const writable = await handle.createWritable();
      await file.stream().pipeTo(writable);
      return true;
    } catch {
      return false;
    }
  },
  load: async (id) => {
    try {
      const directory = await mediaDirectory();
      if (!directory) {
        return null;
      }
      return await (await directory.getFileHandle(id)).getFile();
    } catch {
      return null;
    }
  },
  remove: async (id) => {
    try {
      await (await mediaDirectory())?.removeEntry(id);
    } catch {
      // Already gone.
    }
  },
};

/** Files opened during this visit, by fingerprint, so they play without being kept. */
const opened = new Map<string, Blob>();

export function rememberFile(id: string, file: Blob): void {
  opened.set(id, file);
}

export function openedFile(id: string): Blob | null {
  return opened.get(id) ?? null;
}

export function forgetFile(id: string): void {
  opened.delete(id);
}
