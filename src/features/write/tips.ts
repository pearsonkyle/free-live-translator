import type { Tip } from '../../engines/writing/score';
import type { WriteMessages } from './messages';

/** A scorer tip as a sentence for the learner. */
export function tipText(tip: Tip, t: WriteMessages): string {
  switch (tip.kind) {
    case 'missing':
      return t.tips.missing(tip.stroke);
    case 'extra':
      return t.tips.extra(tip.drawn);
    case 'reversed':
      return t.tips.reversed(tip.stroke, t.directions[tip.direction]);
    case 'order':
      return t.tips.order(tip.stroke, tip.drawnAs);
    case 'shape':
      return t.tips.shape(tip.stroke);
    case 'start':
      return t.tips.start(tip.stroke, t.moves[tip.move]);
    case 'short':
      return t.tips.short(tip.stroke);
    case 'long':
      return t.tips.long(tip.stroke);
    case 'size':
      return t.tips.size(tip.bigger);
  }
}
