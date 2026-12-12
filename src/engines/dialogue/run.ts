import type { DialogueNode, Expression, Intent, Scenario } from '../../content/talk';
import { bestMatch, fillTemplate, MATCH_THRESHOLD, type MatchContext } from './match';

/**
 * A conversation in progress: where it is in the scenario's graph, the slot
 * values heard so far, and the turns so far. Pure, so the page only renders
 * it and tests can play whole conversations.
 */

export interface Turn {
  id: number;
  who: 'buddy' | 'learner';
  text: string;
  /** English, for buddy lines and model answers. */
  translation: string | null;
  expression?: Expression;
  /** Learner turns: how well it matched, 0–1. */
  score?: number;
  /** Learner turns: said after "Help me say it", or taken from "Did you mean". */
  helped?: boolean;
  /** Learner turns: not understood; the buddy asked "Did you mean…?". */
  unsure?: boolean;
  /** Learner turns: the model answer of the intent it matched (for feedback). */
  model?: string;
}

export interface DialogueState {
  node: string;
  slots: Record<string, string>;
  turns: Turn[];
  /** Model answers the learner needed help with, for review. */
  helped: string[];
  misses: number;
  done: boolean;
}

export type Outcome =
  | { kind: 'matched'; intent: Intent; score: number }
  | { kind: 'unsure'; suggestion: Intent; score: number }
  | { kind: 'silent' };

export function nodeOf(scenario: Scenario, id: string): DialogueNode {
  const found = scenario.nodes[id];
  if (!found) {
    throw new Error(`${scenario.id}: no node "${id}"`);
  }
  return found;
}

/** A template with the slots heard so far; a slot not yet heard takes its first listed value. */
export function fillLine(
  scenario: Scenario,
  template: string,
  slots: Readonly<Record<string, string>>,
): string {
  const defaults: Record<string, string> = { number: '两', time: '三点', name: '' };
  for (const [name, values] of Object.entries(scenario.slots)) {
    defaults[name] = values[0] ?? '';
  }
  return fillTemplate(template, { ...defaults, ...slots });
}

function buddyTurn(
  scenario: Scenario,
  id: string,
  slots: Record<string, string>,
  turnId: number,
): Turn {
  const line = nodeOf(scenario, id).buddy;
  return {
    id: turnId,
    who: 'buddy',
    text: fillLine(scenario, line.text, slots).replace(/[，,]\s*([！!。？?])/u, '$1'),
    translation: fillLine(scenario, line.translation, slots).replace(/,\s*([!.?])/, '$1'),
    ...(line.expression ? { expression: line.expression } : {}),
  };
}

export function startDialogue(scenario: Scenario): DialogueState {
  return {
    node: scenario.start,
    slots: {},
    turns: [buddyTurn(scenario, scenario.start, {}, 1)],
    helped: [],
    misses: 0,
    done: nodeOf(scenario, scenario.start).end,
  };
}

function moveOn(
  scenario: Scenario,
  state: DialogueState,
  learner: Omit<Turn, 'id' | 'who'>,
  intent: Intent,
  slots: Record<string, string>,
): DialogueState {
  const nextSlots = { ...state.slots, ...slots };
  const learnerId = (state.turns[state.turns.length - 1]?.id ?? 0) + 1;
  const turns: Turn[] = [
    ...state.turns,
    { id: learnerId, who: 'learner', ...learner },
    buddyTurn(scenario, intent.next, nextSlots, learnerId + 1),
  ];
  const model = fillLine(scenario, intent.model, nextSlots);
  return {
    node: intent.next,
    slots: nextSlots,
    turns,
    helped:
      learner.helped && !state.helped.includes(model) ? [...state.helped, model] : state.helped,
    misses: state.misses,
    done: nodeOf(scenario, intent.next).end,
  };
}

/** The learner's answer: on to the next line, or "Did you mean…?". */
export function respond(
  scenario: Scenario,
  state: DialogueState,
  said: string,
  context: MatchContext,
  options: { helped?: boolean } = {},
): { state: DialogueState; outcome: Outcome } {
  const here = nodeOf(scenario, state.node);
  if (state.done || here.intents.length === 0) {
    return { state, outcome: { kind: 'silent' } };
  }
  const text = said.trim();
  const match = bestMatch(text, here.intents, (intent) => intent.accept, context);
  if (!match) {
    return { state, outcome: { kind: 'silent' } };
  }
  const helped = options.helped ?? false;
  if (match.score >= MATCH_THRESHOLD) {
    const next = moveOn(
      scenario,
      state,
      {
        text,
        translation: null,
        score: match.score,
        helped,
        model: fillLine(scenario, match.item.model, { ...state.slots, ...match.slots }),
      },
      match.item,
      match.slots,
    );
    return { state: next, outcome: { kind: 'matched', intent: match.item, score: match.score } };
  }
  const learnerId = (state.turns[state.turns.length - 1]?.id ?? 0) + 1;
  return {
    state: {
      ...state,
      turns: [
        ...state.turns,
        {
          id: learnerId,
          who: 'learner',
          text,
          translation: null,
          score: match.score,
          unsure: true,
        },
      ],
      misses: state.misses + 1,
    },
    outcome: { kind: 'unsure', suggestion: match.item, score: match.score },
  };
}

/** The learner takes the suggested answer after "Did you mean…?". */
export function acceptSuggestion(
  scenario: Scenario,
  state: DialogueState,
  intent: Intent,
): DialogueState {
  if (state.done) {
    return state;
  }
  const model = fillLine(scenario, intent.model, state.slots);
  return moveOn(
    scenario,
    state,
    {
      text: model,
      translation: fillLine(scenario, intent.modelTranslation, state.slots),
      helped: true,
      model,
    },
    intent,
    {},
  );
}

/** The model answers the learner can say here, filled with what was heard so far. */
export function suggestions(
  scenario: Scenario,
  state: DialogueState,
): { intent: Intent; text: string; translation: string }[] {
  return nodeOf(scenario, state.node).intents.map((intent) => ({
    intent,
    text: fillLine(scenario, intent.model, state.slots),
    translation: fillLine(scenario, intent.modelTranslation, state.slots),
  }));
}

export { MATCH_THRESHOLD };
