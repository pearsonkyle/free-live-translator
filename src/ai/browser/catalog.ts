/**
 * Models that can run inside the browser, chosen from the benchmark in
 * docs/ai.md. Each file is pinned to a Hugging Face revision and its SHA-256,
 * so what the learner downloads is exactly what was tested.
 */

export type ModelFileRole = 'model' | 'mmproj';

export interface ModelFile {
  role: ModelFileRole;
  path: string;
  /** Size in bytes. */
  size: number;
  sha256: string;
}

export type ModelMedia = 'image' | 'audio';

export interface BrowserModel {
  id: string;
  name: string;
  /** Hugging Face repository, e.g. unsloth/Qwen3-0.6B-GGUF. */
  repo: string;
  revision: string;
  files: ModelFile[];
  /** Rough memory needed while it runs, in MB (weights plus an 8k context). */
  memoryMb: number;
  licence: { name: string; url: string };
  /** What else it understands besides text. */
  media: ModelMedia[];
  /** Short reason to pick it, for the list in Settings → AI. */
  strength: 'smallest' | 'phone' | 'best' | 'media';
  /** Whether a template switch turns step-by-step thinking on and off. */
  thinkingSwitch: boolean;
}

const APACHE = {
  name: 'Apache 2.0',
  url: 'https://www.apache.org/licenses/LICENSE-2.0',
};

const LFM = {
  name: 'LFM Open License v1.0',
  url: 'https://huggingface.co/LiquidAI/LFM3-1.7B/blob/main/LICENSE',
};

export const BROWSER_MODELS: readonly BrowserModel[] = [
  {
    id: 'qwen3-0.6b-q4km',
    name: 'Qwen3 0.6B',
    repo: 'unsloth/Qwen3-0.6B-GGUF',
    revision: '50968a4468ef4233ed78cd7c3de230dd1d61a56b',
    files: [
      {
        role: 'model',
        path: 'Qwen3-0.6B-Q4_K_M.gguf',
        size: 396705472,
        sha256: 'ac2d97712095a558e31573f62f466a3f9d93990898b0ec79d7c974c1780d524a',
      },
    ],
    memoryMb: 900,
    licence: APACHE,
    media: [],
    strength: 'smallest',
    thinkingSwitch: true,
  },
  {
    id: 'bonsai2-2b-ternary',
    name: 'Ternary Bonsai 2 2B',
    repo: 'prism-ml/Ternary-Bonsai-2-2B-gguf',
    revision: 'a6032a5089ac27e96be3a80c7b42d1ad0bd89887',
    files: [
      {
        role: 'model',
        path: 'Ternary-Bonsai-2-2B-Q2_0.gguf',
        size: 546689504,
        sha256: 'c2893fa6f951daee8b7263d5f49b455e57989ef56417a22125b03566dc560650',
      },
    ],
    memoryMb: 1100,
    licence: APACHE,
    media: [],
    strength: 'phone',
    thinkingSwitch: true,
  },
  {
    id: 'lfm3-1.7b-q4',
    name: 'LFM3 1.7B',
    repo: 'LiquidAI/LFM3-1.7B-GGUF',
    revision: 'cd0c74c575b5c416f3011b5b4c298077f26ca8c2',
    files: [
      {
        role: 'model',
        path: 'LFM3-1.7B-QAD-Q4_0.gguf',
        size: 1049615680,
        sha256: '43a7d09a0e9cba91b63eb7052488b9564569bddfd65754d2e426465e572a7452',
      },
    ],
    memoryMb: 1700,
    licence: LFM,
    media: [],
    strength: 'best',
    thinkingSwitch: true,
  },
  {
    id: 'lfm3-omni-2b-q4',
    name: 'LFM3 Omni 2B',
    repo: 'LiquidAI/LFM3-Omni-2B-GGUF',
    revision: 'd508b88f08a5b4286f2d2805a6a8d69a0ff44c72',
    files: [
      {
        role: 'model',
        path: 'LFM3-Omni-2B-Q4_0.gguf',
        size: 1049617920,
        sha256: '6d2273a383b92dd7c5db0eb4c8dfeae13e805b485a6621c4b391ae179c2b5f28',
      },
      {
        role: 'mmproj',
        path: 'mmproj-LFM3-Omni-2B-Q4_0.gguf',
        size: 270576544,
        sha256: 'c7341273f1757b33ccd9e6f8b17007eb81307d26c90d8c36c22efb45fd3d82eb',
      },
    ],
    memoryMb: 2100,
    licence: LFM,
    media: ['image', 'audio'],
    strength: 'media',
    thinkingSwitch: true,
  },
];

export function browserModel(id: string): BrowserModel | null {
  return BROWSER_MODELS.find((model) => model.id === id) ?? null;
}

/** Where a file is downloaded from: the pinned revision on Hugging Face. */
export function fileUrl(model: BrowserModel, file: ModelFile): string {
  return `https://huggingface.co/${model.repo}/resolve/${model.revision}/${file.path}`;
}

export function downloadSize(model: BrowserModel): number {
  return model.files.reduce((total, file) => total + file.size, 0);
}

export function modelSource(model: BrowserModel): { url: string; mmprojUrl?: string } {
  const main = model.files.find((file) => file.role === 'model');
  const mmproj = model.files.find((file) => file.role === 'mmproj');
  if (!main) {
    throw new Error(`${model.id} has no model file`);
  }
  return {
    url: fileUrl(model, main),
    ...(mmproj ? { mmprojUrl: fileUrl(model, mmproj) } : {}),
  };
}

export type FitProblem = 'memory' | 'storage' | null;

/**
 * Whether the device can hold and run a model. `deviceMemory` is in GB and is
 * rounded down by the browser (and missing in Safari and Firefox), so it only
 * refuses when it is clearly too small.
 */
export function fitProblem(
  model: BrowserModel,
  device: { deviceMemoryGb: number | null; freeBytes: number | null },
): FitProblem {
  if (device.deviceMemoryGb !== null && device.deviceMemoryGb * 1024 < model.memoryMb * 1.5) {
    return 'memory';
  }
  if (device.freeBytes !== null && device.freeBytes < downloadSize(model) * 1.2) {
    return 'storage';
  }
  return null;
}
