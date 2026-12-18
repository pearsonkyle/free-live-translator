import { create } from 'zustand';

/**
 * Whether the helper's chat is open, and whether it is working. Kept apart
 * from the chat itself so the button on every page loads none of the model
 * code until the learner opens it.
 */
interface AssistantUi {
  open: boolean;
  prefill: string;
  compose: (text: string) => void;
  busy: boolean;
  setOpen: (open: boolean) => void;
}

export const useAssistantUi = create<AssistantUi>()((set) => ({
  open: false,
  prefill: '',
  compose: (prefill) => {
    set({ open: true, prefill });
  },
  busy: false,
  setOpen: (open) => {
    set({ open });
  },
}));
