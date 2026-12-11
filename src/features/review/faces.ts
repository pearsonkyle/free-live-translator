import type { Settings } from '../../app/settings';
import type { CardFace, CardRow } from '../../data/db';
import type { VoiceApi } from '../words/voiceContext';

/** The skills the learner wants cards for that this device can practise now. */
export function activeFaces(
  settings: Pick<Settings, 'faceRecall' | 'faceListen' | 'faceWrite'>,
  voice: Pick<VoiceApi, 'canSpeak'>,
): { faces: CardFace[]; usable: (card: Pick<CardRow, 'face' | 'lang'>) => boolean } {
  const faces: CardFace[] = ['recognise'];
  if (settings.faceRecall) faces.push('recall');
  if (settings.faceListen) faces.push('listen');
  if (settings.faceWrite) faces.push('write');
  const usable = (card: Pick<CardRow, 'face' | 'lang'>): boolean => {
    // Writing cards are written on a pad, or on paper when a character has no stroke data.
    if (card.face === 'recognise' || card.face === 'recall' || card.face === 'write') {
      return true;
    }
    if (card.face === 'listen') {
      return voice.canSpeak(card.lang === 'zh-HK' ? 'cantonese' : 'mandarin');
    }
    // Speaking cards are practised in their own exercises.
    return false;
  };
  return { faces, usable };
}
