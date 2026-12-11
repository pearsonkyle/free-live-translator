import type { Persona, Settings } from '../../app/settings';

/** What each kind of learner gets by default; all of it can be changed in Me. */
export function personaDefaults(persona: Persona): Partial<Settings> {
  switch (persona) {
    case 'ear':
      return { romanisation: 'always', faceListen: true };
    case 'eye':
      return { romanisation: 'tap', faceRecall: true, faceWrite: true };
    case 'heritage':
      return { romanisation: 'tap' };
    case 'traveller':
      return { romanisation: 'always' };
  }
}

/** Where the course starts: heritage speakers skip the sound basics, travellers go to phrases. */
export function personaStart(persona: Persona | null, track: Settings['track']): string | null {
  if (persona === 'heritage') {
    return 'f4';
  }
  if (persona === 'traveller') {
    return track === 'cantonese' ? 'yue-u1' : 'hsk1-u1';
  }
  return null;
}
