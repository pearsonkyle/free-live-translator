import { create } from 'zustand';

/**
 * Whether the helper's chat is open, and whether it is working. Kept apart
 * from the chat itself so the button on every page loads none of the model
 * code until the learner opens it.
 */
interface AssistantUi {
  open: boolean;
  busy: boolean;
  setOpen: (open: boolean) => void;
}

export const useAssistantUi = create<AssistantUi>()((set) => ({
  open: false,
  busy: false,
  setOpen: (open) => {
    set({ open });
  },
}));
