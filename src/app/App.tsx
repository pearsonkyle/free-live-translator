import { lazy, Suspense, useCallback, useEffect, useState, type JSX, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { LocaleContext } from '../i18n/context';
import { detectLocale, readLocale, saveLocale, type Locale } from '../i18n/locale';
import { safeLocalStorage } from '../lib/sessionMarker';
import SpikePage from '../features/translator/SpikePage';
import Explore from './Explore';
import { AppShell } from './AppShell';
import { SetLocaleContext } from './localeControl';

const LearnPage = lazy(() => import('../features/learn/LearnPage'));
const LessonPage = lazy(() => import('../features/learn/LessonPage'));
const StoryPage = lazy(() => import('../features/learn/StoryPage'));
const TestPage = lazy(() => import('../features/learn/TestPage'));
const PlacementPage = lazy(() => import('../features/learn/PlacementPage'));
const InteractivePage = lazy(() => import('../features/assistant/InteractivePage'));
const FeedPage = lazy(() => import('../features/feed/FeedPage'));
const ReviewPage = lazy(() => import('../features/review/ReviewPage'));
const MePage = lazy(() => import('../features/me/MePage'));
const OfflinePage = lazy(() => import('../features/offline/OfflinePage'));
const TransferPage = lazy(() => import('../features/transfer/TransferPage'));
const AboutPage = lazy(() => import('../features/about/AboutPage'));
const NotFoundPage = lazy(() => import('./NotFoundPage'));
const WordsLayout = lazy(() => import('../features/words/WordsLayout'));
const DictionaryPage = lazy(() => import('../features/dictionary/DictionaryPage'));
const CharPage = lazy(() => import('../features/char/CharPage'));
const ReaderPage = lazy(() => import('../features/reader/ReaderPage'));
const WritePage = lazy(() => import('../features/write/WritePage'));
const RecorderPage = lazy(() => import('../features/write/RecorderPage'));
const DrillPage = lazy(() => import('../features/lookalikes/DrillPage'));
const TonesPage = lazy(() => import('../features/speak/TonesPage'));
const ShadowPage = lazy(() => import('../features/speak/ShadowPage'));
const ClipsPage = lazy(() => import('../features/clips/ClipsPage'));
const ScenePage = lazy(() => import('../features/clips/ScenePage'));
const FilePage = lazy(() => import('../features/clips/media/FilePage'));
const OnlinePage = lazy(() => import('../features/clips/online/OnlinePage'));
const TalkListPage = lazy(() => import('../features/talk/TalkListPage'));
const TalkPage = lazy(() => import('../features/talk/TalkPage'));
const FreeTalkPage = lazy(() => import('../features/talk/FreeTalkPage'));
const AchievementsPage = lazy(() => import('../features/achievements/AchievementsPage'));
const HabitsPage = lazy(() => import('../features/habits/HabitsPage'));
const PlanPage = lazy(() => import('../features/plan/PlanPage'));
const SettingsPage = lazy(() => import('../features/me/SettingsPage'));
const AiSettingsPage = lazy(() => import('../features/ai/AiSettingsPage'));
const NotesPage = lazy(() => import('../features/notes/NotesPage'));

/** The saved choice, else the browser's own language. */
function initialLocale(): Locale {
  return readLocale(safeLocalStorage()) ?? detectLocale(navigator.languages);
}

/** A page loaded on first visit; the frame stays while it loads. */
function Lazy({ children }: { children: ReactNode }): JSX.Element {
  return <Suspense fallback={<div className="page" aria-busy="true" />}>{children}</Suspense>;
}

/**
 * Opens straight into the translator, in the interface language last chosen.
 * The learning pages sit around it, one tab each. Needs a router around it
 * (BrowserRouter in main.tsx, MemoryRouter in tests).
 */
export function App(): JSX.Element {
  const [locale, setLocale] = useState(initialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const changeLocale = useCallback((next: Locale): void => {
    setLocale(next);
    saveLocale(safeLocalStorage(), next);
  }, []);

  return (
    <LocaleContext value={locale}>
      <SetLocaleContext value={changeLocale}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="explore" element={<Explore />} />
            <Route index element={<Navigate replace to="/feed" />} />
            <Route path="translate" element={<SpikePage onLocaleChange={changeLocale} />} />
            <Route
              element={
                <Lazy>
                  <WordsLayout />
                </Lazy>
              }
            >
              <Route
                path="learn"
                element={
                  <Lazy>
                    <LearnPage />
                  </Lazy>
                }
              />
              <Route
                path="learn/placement"
                element={
                  <Lazy>
                    <PlacementPage />
                  </Lazy>
                }
              />
              <Route
                path="learn/test/:id"
                element={
                  <Lazy>
                    <TestPage />
                  </Lazy>
                }
              />
              <Route
                path="learn/story/:id"
                element={
                  <Lazy>
                    <StoryPage />
                  </Lazy>
                }
              />
              <Route
                path="learn/:lesson"
                element={
                  <Lazy>
                    <LessonPage />
                  </Lazy>
                }
              />
              <Route
                path="interactive"
                element={
                  <Lazy>
                    <InteractivePage />
                  </Lazy>
                }
              />
              <Route
                path="feed"
                element={
                  <Lazy>
                    <FeedPage />
                  </Lazy>
                }
              />
              <Route
                path="review"
                element={
                  <Lazy>
                    <ReviewPage />
                  </Lazy>
                }
              />
              <Route
                path="dictionary"
                element={
                  <Lazy>
                    <DictionaryPage />
                  </Lazy>
                }
              />
              <Route
                path="dictionary/:word"
                element={
                  <Lazy>
                    <DictionaryPage />
                  </Lazy>
                }
              />
              <Route
                path="char/:char"
                element={
                  <Lazy>
                    <CharPage />
                  </Lazy>
                }
              />
              <Route
                path="write/:char"
                element={
                  <Lazy>
                    <WritePage />
                  </Lazy>
                }
              />
              <Route
                path="read"
                element={
                  <Lazy>
                    <ReaderPage />
                  </Lazy>
                }
              />
              <Route
                path="practice/lookalikes"
                element={
                  <Lazy>
                    <DrillPage />
                  </Lazy>
                }
              />
              <Route
                path="tones"
                element={
                  <Lazy>
                    <TonesPage />
                  </Lazy>
                }
              />
              <Route
                path="speak"
                element={
                  <Lazy>
                    <ShadowPage />
                  </Lazy>
                }
              />
              <Route
                path="clips"
                element={
                  <Lazy>
                    <ClipsPage />
                  </Lazy>
                }
              />
              <Route
                path="clips/:id"
                element={
                  <Lazy>
                    <ScenePage />
                  </Lazy>
                }
              />
              <Route
                path="clips/online"
                element={
                  <Lazy>
                    <OnlinePage />
                  </Lazy>
                }
              />
              <Route
                path="clips/file/:id"
                element={
                  <Lazy>
                    <FilePage />
                  </Lazy>
                }
              />
              <Route
                path="talk"
                element={
                  <Lazy>
                    <TalkListPage />
                  </Lazy>
                }
              />
              <Route
                path="talk/free"
                element={
                  <Lazy>
                    <FreeTalkPage />
                  </Lazy>
                }
              />
              <Route
                path="talk/:id"
                element={
                  <Lazy>
                    <TalkPage />
                  </Lazy>
                }
              />
            </Route>
            <Route
              path="me"
              element={
                <Lazy>
                  <MePage />
                </Lazy>
              }
            />
            <Route
              path="me/achievements"
              element={
                <Lazy>
                  <AchievementsPage />
                </Lazy>
              }
            />
            <Route
              path="me/settings"
              element={
                <Lazy>
                  <SettingsPage />
                </Lazy>
              }
            />
            <Route
              path="me/ai"
              element={
                <Lazy>
                  <AiSettingsPage />
                </Lazy>
              }
            />
            <Route
              path="notes"
              element={
                <Lazy>
                  <NotesPage />
                </Lazy>
              }
            />
            <Route
              path="me/habits"
              element={
                <Lazy>
                  <HabitsPage />
                </Lazy>
              }
            />
            <Route
              path="plan"
              element={
                <Lazy>
                  <PlanPage />
                </Lazy>
              }
            />
            {/* The study buddy's wardrobe (0.26) became the achievements shelf. */}
            <Route path="me/buddy" element={<Navigate to="/me/achievements" replace />} />
            <Route
              path="me/offline"
              element={
                <Lazy>
                  <OfflinePage />
                </Lazy>
              }
            />
            <Route
              path="me/transfer"
              element={
                <Lazy>
                  <TransferPage />
                </Lazy>
              }
            />
            <Route
              path="dev/writing-recorder"
              element={
                <Lazy>
                  <RecorderPage />
                </Lazy>
              }
            />
            <Route
              path="about"
              element={
                <Lazy>
                  <AboutPage />
                </Lazy>
              }
            />
            <Route
              path="*"
              element={
                <Lazy>
                  <NotFoundPage />
                </Lazy>
              }
            />
          </Route>
        </Routes>
      </SetLocaleContext>
    </LocaleContext>
  );
}
