import type { PageName } from './toolspec';

/**
 * What is where in the app, for the app_guide tool, so the helper answers
 * "how do I…?" from this list instead of guessing at features. Keep it in
 * step with the routes in src/app/App.tsx (a test checks every page is here).
 */

export interface GuideEntry {
  page: PageName;
  /** What the page is for, in one line. */
  what: string;
  /** How to use it, in one or two short lines. */
  how: string;
  /** Extra words people use for it. */
  keywords: string;
}

export const GUIDE: readonly GuideEntry[] = [
  {
    page: 'interactive',
    what: 'Word matching and custom interactive lessons with Mo.',
    how: 'Open Explore → Interactive Pages. Try an offline match or set up Mo to draft a quiz. Games with custom code require the interactive pages switch in AI settings.',
    keywords: 'games exercises quiz custom pages playground',
  },
  {
    page: 'translate',
    what: 'Live translation of speech or typed text between Chinese and English.',
    how: 'Speak or type in English or Chinese. The app detects the direction. Tap any Chinese word to see it in the dictionary.',
    keywords: 'translator microphone listen speech captions conversation',
  },
  {
    page: 'learn',
    what: 'The course: units of short lessons, stories and level tests, from pinyin to HSK 3.',
    how: 'Open the next lesson under "Up next". Each lesson teaches a few words and one grammar point.',
    keywords: 'course lesson unit grammar hsk test story placement',
  },
  {
    page: 'review',
    what: 'Spaced-repetition flashcards for the words you are learning.',
    how: 'Do the reviews that are due each day; mark how well you remembered. Decks hold saved and HSK words.',
    keywords: 'flashcards srs cards deck due anki memory',
  },
  {
    page: 'feed',
    what: 'A personal feed of short activities picked from what you enjoy and what is due.',
    how: 'Scroll and tap a card to start it; each card says why it was picked.',
    keywords: 'for you home daily suggestions',
  },
  {
    page: 'dictionary',
    what: 'A Chinese–English dictionary with readings, levels, stroke order and look-alikes.',
    how: 'Search by characters, pinyin or English. Add a word to review from its page.',
    keywords: 'look up word meaning pinyin search characters',
  },
  {
    page: 'reader',
    what: 'Paste any Chinese text to read it with pinyin and tap-to-look-up.',
    how: 'Paste text, then tap words to see them and save them to review.',
    keywords: 'read text article paste graded reading',
  },
  {
    page: 'tones',
    what: 'Tone practice: hear and say the four tones, with a pitch chart of your voice.',
    how: 'Set your voice range once, then do listening and speaking drills.',
    keywords: 'tone pitch pronunciation listening drill',
  },
  {
    page: 'speak',
    what: 'Shadowing: repeat after a voice and see what to fix.',
    how: 'Play a line, record yourself, and compare.',
    keywords: 'speaking shadowing pronunciation repeat record microphone',
  },
  {
    page: 'write',
    what: 'Handwriting: stroke order of a character, and writing it with your finger or mouse.',
    how: 'Open it for one character (for example 好); watch the strokes, then trace and write.',
    keywords: 'handwriting stroke order draw write character',
  },
  {
    page: 'lookalikes',
    what: 'Characters that look alike (such as 人 and 入), with drills to tell them apart.',
    how: 'Pick a pair and do the quick drill.',
    keywords: 'similar confusing characters look alike',
  },
  {
    page: 'clips',
    what: 'Short animated scenes, your own videos or audio with subtitles, and online videos you choose.',
    how: 'Choose Make study clips for local recordings up to 100 MB and 5 minutes. For YouTube or Bilibili, use subtitles or Listen along.',
    keywords: 'video movie scene listening subtitles youtube media',
  },
  {
    page: 'talk',
    what: 'Speaking conversations for everyday situations, typed or spoken.',
    how: 'Choose a conversation and answer each line; the waveform shows the voice.',
    keywords: 'conversation dialogue speaking role play',
  },
  {
    page: 'chat',
    what: 'Chat freely: an open conversation in simple Chinese with your own model.',
    how: 'Pick a topic and press Start; tap words for meanings, add new words to review, and see a gentle correction of what you wrote.',
    keywords: 'chat free conversation practice writing talk',
  },
  {
    page: 'notes',
    what: 'Notes the helper wrote for you, with diagrams.',
    how: 'Read, delete or export a note as Markdown.',
    keywords: 'notes summary diagram saved',
  },
  {
    page: 'me',
    what: 'Your profile: level, days studied, words known, and links to everything about you.',
    how: 'Open Achievements, Habits, Offline, Backup and Settings from here.',
    keywords: 'profile account progress stats',
  },
  {
    page: 'plan',
    what: 'The year plan: HSK 1 to HSK 3 in 52 weeks, a short lesson most days, with this week’s lessons and the pace.',
    how: 'See the week you are in, whether you are ahead or behind, and move the start date if you like.',
    keywords: 'year plan schedule week goal pace hsk calendar target',
  },
  {
    page: 'habits',
    what: 'When and how you study, shown honestly, and how apps try to hold your attention.',
    how: 'Look at your week, your session lengths, and your chance of studying tomorrow.',
    keywords: 'statistics charts streak behaviour time',
  },
  {
    page: 'achievements',
    what: 'Badges for milestones, shown quietly, with how to earn each one.',
    how: 'Locked badges say what to do next.',
    keywords: 'badges rewards milestones',
  },
  {
    page: 'settings',
    what: 'Appearance, learning track (Mandarin or Cantonese), script, pinyin display, voice and more.',
    how: 'Choose a theme, text size, Simplified or Traditional, and when pinyin shows.',
    keywords: 'options theme dark light font pinyin traditional simplified cantonese',
  },
  {
    page: 'ai',
    what: 'Set up the AI helper: your own computer (LM Studio, Ollama, llama.cpp) or a model in this browser.',
    how: 'Pick where the model runs, test the connection, and choose what the helper may do.',
    keywords: 'assistant model llm server lm studio ollama download',
  },
  {
    page: 'offline',
    what: 'What is saved for use without internet, and how much space it takes.',
    how: 'Everything saves automatically on Wi-Fi; check here that it is ready for airplane mode.',
    keywords: 'download storage airplane internet',
  },
  {
    page: 'backup',
    what: 'Back up your progress to a file or move it to another device.',
    how: 'Export a backup file, or import one with a preview of what changes.',
    keywords: 'export import transfer sync device file phone computer move backup restore',
  },
];

/** "transfers" and "transfer" are the same word here. */
function stem(word: string): string {
  return word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
}

function wordSet(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z一-鿿]+/)
      .filter(Boolean)
      .map(stem),
  );
}

/** Guide entries for a question, best matches first; all of them when nothing matches. */
export function guideFor(topic: string | undefined): GuideEntry[] {
  const words = (topic ?? '')
    .toLowerCase()
    .split(/[^a-z一-鿿]+/)
    .filter((word) => word.length > 2);
  if (words.length === 0) {
    return [...GUIDE];
  }
  // Whole words only ("phone" is not "microphone"). The page's name and keywords
  // count more than a passing mention in its description.
  const asked = words.map(stem);
  const scored = GUIDE.map((entry) => {
    const what = wordSet(entry.what);
    const keys = wordSet(`${entry.page} ${entry.keywords}`);
    const score = asked.reduce(
      (sum, word) => sum + (keys.has(word) ? 2 : 0) + (what.has(word) ? 1 : 0),
      0,
    );
    return { entry, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.length > 0 ? scored.slice(0, 4).map((item) => item.entry) : [...GUIDE];
}
