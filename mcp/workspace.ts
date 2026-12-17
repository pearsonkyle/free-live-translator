import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { toolDefinitions, toolSpec } from '../src/ai/toolspec';
import { runTool, unconfirmedWrite, type ToolContext } from '../src/ai/tools';
import type { ToolDefinition } from '../src/ai/types';
import { DEFAULT_SETTINGS, type Settings } from '../src/app/settings';
import type { ContentStore } from '../src/content/store';
import { createBackup, decodeBackup, mergeBackup } from '../src/data/backup';
import { LearnDatabase } from '../src/data/db';
import { fileContentStore } from './fileContent';

/**
 * The learner's data for the MCP server: a backup file in a folder, read into
 * an in-memory database at start and written back after every change. The
 * app imports the same file (Me → Transfer) with a preview of what it adds.
 */

export const BACKUP_FILE = 'learn-backup.json';

export interface Workspace {
  folder: string;
  ctx: ToolContext;
  tools: ToolDefinition[];
  call: (name: string, args: unknown) => Promise<ToolReply>;
  save: () => Promise<void>;
  close: () => Promise<void>;
}

export interface ToolReply {
  [key: string]: unknown;
  /** What the tool did, in a sentence, then its result as JSON. */
  content: { type: 'text'; text: string }[];
  isError: boolean;
}

export async function openWorkspace(options: {
  folder: string;
  /** The built content folder (public/content), or a store for tests. */
  content: string | ContentStore;
  now?: () => number;
}): Promise<Workspace> {
  const { folder } = options;
  const now = options.now ?? (() => Date.now());
  await mkdir(folder, { recursive: true });
  const database = new LearnDatabase(`mcp-${String(Math.random()).slice(2)}`);
  let settings: Settings = { ...DEFAULT_SETTINGS };
  const file = join(folder, BACKUP_FILE);
  try {
    const backup = await decodeBackup(new Uint8Array(await readFile(file)));
    await mergeBackup(database, backup);
    settings = { ...settings, ...backup.settings };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error;
    }
  }
  const content =
    typeof options.content === 'string' ? fileContentStore(options.content) : options.content;
  const ctx: ToolContext = {
    database,
    dictionary: () => content.dictionary(),
    settings: () => ({ track: settings.track, script: settings.script }),
    now,
    source: 'mcp',
  };

  const save = async (): Promise<void> => {
    const backup = await createBackup(database, settings, now());
    const temporary = `${file}.${String(process.pid)}.tmp`;
    await writeFile(temporary, `${JSON.stringify(backup, null, 1)}\n`);
    await rename(temporary, file);
  };

  return {
    folder,
    ctx,
    tools: toolDefinitions('mcp'),
    save,
    call: async (name, args) => {
      let outcome = await runTool(name, JSON.stringify(args ?? {}), ctx);
      if (outcome.ok && toolSpec(name)?.writes) {
        try {
          await save();
        } catch {
          outcome = unconfirmedWrite(name);
        }
      }
      return {
        content: [
          { type: 'text', text: outcome.summary },
          { type: 'text', text: JSON.stringify(outcome.result) },
        ],
        isError: !outcome.ok,
      };
    },
    close: async () => {
      database.close();
      await database.delete();
    },
  };
}
