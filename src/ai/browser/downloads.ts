import { create } from 'zustand';
import { AiError } from '../types';
import { BROWSER_MODELS, type BrowserModel } from './catalog';
import {
  clearRetiredDownload,
  type DownloadProgress,
  downloadModel,
  type ModelState,
  type ModelStore,
  modelState,
  removeModel,
} from './library';

/**
 * In-browser model downloads, kept outside any page so a download goes on
 * while the learner moves around the app.
 */

interface DownloadsStore {
  states: Record<string, ModelState>;
  progress: Record<string, DownloadProgress>;
  errors: Record<string, string>;
  refresh: () => Promise<void>;
  start: (model: BrowserModel) => Promise<boolean>;
  stop: (model: BrowserModel) => void;
  remove: (model: BrowserModel) => Promise<void>;
}

let storePromise: Promise<ModelStore> | null = null;
let storeOverride: ModelStore | null = null;

/** Tests pass a fake store; the app loads wllama's on first use. */
export function setModelStore(store: ModelStore | null): void {
  storeOverride = store;
  storePromise = null;
}

function modelStore(): Promise<ModelStore> {
  if (storeOverride) {
    return Promise.resolve(storeOverride);
  }
  storePromise ??= import('./runtime').then(({ wllamaStore }) => wllamaStore());
  return storePromise;
}

const controllers = new Map<string, AbortController>();

function without<T>(record: Record<string, T>, key: string): Record<string, T> {
  const copy = { ...record };
  // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- a plain map keyed by model id
  delete copy[key];
  return copy;
}

export const useModelDownloads = create<DownloadsStore>()((set, get) => ({
  states: {},
  progress: {},
  errors: {},
  refresh: async () => {
    const store = await modelStore();
    await clearRetiredDownload(store).catch(() => undefined);
    const states: Record<string, ModelState> = {};
    for (const model of BROWSER_MODELS) {
      states[model.id] = controllers.has(model.id)
        ? (get().states[model.id] ?? 'partial')
        : await modelState(model, store).catch(() => 'missing' as const);
    }
    set({ states });
  },
  start: async (model) => {
    if (controllers.has(model.id)) {
      return false;
    }
    const controller = new AbortController();
    controllers.set(model.id, controller);
    set((now) => ({
      errors: without(now.errors, model.id),
      progress: { ...now.progress, [model.id]: { stage: 'download', fraction: 0 } },
      states: { ...now.states, [model.id]: 'partial' },
    }));
    let done = false;
    try {
      await downloadModel(model, await modelStore(), {
        signal: controller.signal,
        onProgress: (progress) => {
          set((now) => ({ progress: { ...now.progress, [model.id]: progress } }));
        },
      });
      done = true;
    } catch (error) {
      if (!(error instanceof AiError && error.kind === 'aborted')) {
        set((now) => ({
          errors: {
            ...now.errors,
            [model.id]: error instanceof Error ? error.message : String(error),
          },
        }));
      }
    } finally {
      controllers.delete(model.id);
      set((now) => ({ progress: without(now.progress, model.id) }));
      await get().refresh();
    }
    return done;
  },
  stop: (model) => {
    controllers.get(model.id)?.abort();
  },
  remove: async (model) => {
    controllers.get(model.id)?.abort();
    await removeModel(model, await modelStore());
    await get().refresh();
  },
}));
