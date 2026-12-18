import { create } from 'zustand';

/**
 * Whether the helper's chat is open, and whether it is working. Kept apart
 * from the chat itself so the button on every page loads none of the model
 * code until the learner opens it.
 */
export type LessonTask = 'quiz' | 'game' | 'excerpt';
interface AssistantUi {
  open: boolean;
  prefill: { text: string; task: LessonTask } | null;
  compose: (text: string, task: LessonTask) => void;
  busy: boolean;
  setOpen: (open: boolean) => void;
}

export const useAssistantUi = create<AssistantUi>()((set) => ({
  open: false,
  prefill: null,
  compose: (text, task) => {
    set({ open: true, prefill: { text, task } });
  },
  busy: false,
  setOpen: (open) => {
    set(open ? { open } : { open, prefill: null });
  },
}));
