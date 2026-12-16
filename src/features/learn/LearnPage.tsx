import { useMemo, type JSX } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settings';
import { useShellMessages } from '../../app/shellMessages';
import type { LessonLang, Story } from '../../content/course';
import type { ProgressRow } from '../../data/db';
import { PageHeader } from '../../design/controls';
import { ChevronIcon } from '../../design/navIcons';
import {
  nextLesson,
  progressId,
  testsAfter,
  unitsFor,
  type LearnTrack,
} from '../../engines/lesson/course';
import { scenesFor, SERIES, seriesOf } from '../clips/clipData';
import { SeriesCover } from '../clips/SeriesCover';
import { clipProgressId } from '../clips/player';
import { useClipMessages } from '../clips/messages';
import { PlanLine } from '../plan/PlanLine';
import { COURSE } from './courseData';
import { Contents, PathMap } from './CourseMap';
import { useLearnMessages } from './messages';
import { Onboarding } from './Onboarding';
import { WordPicture } from './parts';
import { learnTrack, useLearnProgress } from './useLearn';
import { useTalkMessages } from '../talk/messages';
import { WaveGlyph } from '../talk/VoiceWave';
import '../../design/learn.css';

function LinkRow({
  to,
  title,
  detail,
}: {
  to: string;
  title: string;
  detail?: string | undefined;
}): JSX.Element {
  return (
    <li>
      <Link className="link-row" to={to}>
        <span className="stack tight">
          <span className="field-label">{title}</span>
          {detail !== undefined && <span className="muted small">{detail}</span>}
        </span>
        <ChevronIcon />
      </Link>
    </li>
  );
}

/** The way to Talk: short spoken role-plays. */
function TalkCard(): JSX.Element {
  const t = useTalkMessages().talk;
  return (
    <Link className="panel entry-card learn-talk" to="/talk">
      <WaveGlyph />
      <span className="stack tight">
        <span className="field-label">{t.learnCard}</span>
        <span className="muted small">{t.learnCardDetail}</span>
      </span>
      <ChevronIcon />
    </Link>
  );
}

function trackLangs(track: LearnTrack): readonly LessonLang[] {
  if (track === 'both') {
    return ['zh-Hans', 'zh-HK'];
  }
  return track === 'cantonese' ? ['zh-HK'] : ['zh-Hans'];
}

function StoryRow({ story, done }: { story: Story; done: boolean }): JSX.Element {
  const t = useLearnMessages().page;
  return (
    <li>
      <Link className="link-row story-row" to={`/learn/story/${story.id}`}>
        <span className="story-thumb" aria-hidden="true">
          <WordPicture word={{ word: story.picture, gloss: story.title }} size={40} />
        </span>
        <span className="stack tight">
          <span className="field-label">
            {story.title}{' '}
            <span className="hz" lang={story.lang}>
              {story.zh}
            </span>
          </span>
          {/* The level is the heading of the group this row sits in. */}
          {done && <span className="muted small">{t.done}</span>}
        </span>
        <ChevronIcon />
      </Link>
    </li>
  );
}

/** Where the learner is in the year plan, and the way to it. */
/** The level a story or unit belongs to, as the course names levels. */
function storyLevel(story: Story): string {
  if (story.lang === 'zh-HK') {
    return 'cantonese';
  }
  return story.level === 0 ? 'foundations' : `hsk${String(story.level)}`;
}

/** The foundations' stories go with HSK 1. */
function levelKey(level: string | undefined): string {
  return level === 'foundations' ? 'hsk1' : (level ?? 'hsk1');
}

/** Stories by level, in course order, so the list stays short as the course grows. */
function storyGroups(stories: readonly Story[]): { key: string; stories: Story[] }[] {
  const groups: { key: string; stories: Story[] }[] = [];
  for (const story of stories) {
    const key = levelKey(storyLevel(story));
    const group = groups.find((each) => each.key === key);
    if (group) {
      group.stories.push(story);
    } else {
      groups.push({ key, stories: [story] });
    }
  }
  return groups;
}

function AnimeShorts({
  track,
  rows,
}: {
  track: LearnTrack;
  rows: ReadonlyMap<string, ProgressRow>;
}): JSX.Element {
  const t = useClipMessages();
  const episodes = scenesFor(track);
  return (
    <section className="anime-shorts" aria-labelledby="anime-shorts">
      <div className="row wrap">
        <h2 id="anime-shorts" className="section-title">
          {t.list.shorts}
        </h2>
        <span className="spacer" />
        <Link className="small" to="/clips">
          {t.player.allClips} →
        </Link>
      </div>
      <div className="story-shelf">
        {SERIES.map((series) => {
          const chapters = episodes.filter((clip) => seriesOf(clip.id) === series);
          const next =
            chapters.find((clip) => rows.get(clipProgressId(clip.id))?.status !== 'done') ??
            chapters[0];
          if (!next) return null;
          return (
            <Link
              className="series-pick"
              key={series.id}
              to={'/clips/' + next.id}
              title={next.title}
            >
              <SeriesCover series={series} episode={next.id.slice(-2).toUpperCase()} />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** Learn: what to do next, the course, level checks and stories. */
export default function LearnPage(): JSX.Element {
  const settings = useSettings();
  if (!settings.onboarded) {
    return <Onboarding />;
  }
  return <Course />;
}

function Course(): JSX.Element {
  const shell = useShellMessages().learn;
  const t = useLearnMessages().page;
  const settings = useSettings();
  const track = learnTrack(settings.track);
  const progress = useLearnProgress();
  const units = useMemo(() => unitsFor(COURSE, track), [track]);
  const next = progress.ready ? nextLesson(units, progress.done, progress.start) : null;
  const langs = trackLangs(track);
  const stories = COURSE.stories.filter((story) => langs.includes(story.lang));
  const groups = storyGroups(stories);
  const tests = units.flatMap((unit) => testsAfter(COURSE, unit.id));
  const started = progress.done.size > 0;
  const testDetail = (row: ProgressRow | undefined): string | undefined =>
    row ? t.best(row.best ?? 0) : undefined;
  const CourseView = settings.experience === 'classic' ? Contents : PathMap;

  return (
    <main className="page learn-page">
      <PageHeader title={shell.title} lead={t.lead} />

      {progress.ready && (
        <section className="panel highlight up-next stack tight" aria-labelledby="up-next">
          <h2 className="mono-label" id="up-next">
            {started ? t.continueTitle : t.startTitle}
          </h2>
          {next ? (
            <div className="row up-next-row">
              <span className="stack tight">
                <span className="up-next-title">{next.lesson.title}</span>
                <span className="muted small">
                  {next.unit.label} · {next.unit.title} · {t.lessonNumber(next.index + 1)}
                </span>
              </span>
              <span className="spacer" />
              <Link
                className="btn primary big"
                to={`/learn/${next.lesson.id}`}
                state={{ from: 'plan' }}
              >
                {started ? t.resume : t.start}
              </Link>
            </div>
          ) : (
            <p>{t.allDone}</p>
          )}
          {track !== 'cantonese' && <PlanLine />}
        </section>
      )}

      <TalkCard />
      <AnimeShorts track={track} rows={progress.rows} />

      <section className="stack learn-course" aria-labelledby="course-title">
        <h2 className="section-title" id="course-title">
          {t.courseTitle}
        </h2>
        <CourseView
          units={units}
          rows={progress.rows}
          done={progress.done}
          next={next?.lesson.id ?? null}
          testsAfter={(unitId) => testsAfter(COURSE, unitId)}
        />
      </section>

      <div className="grid-2 learn-more">
        <section className="stack tight" aria-labelledby="learn-level">
          <h2 className="section-title" id="learn-level">
            {t.testTitle}
          </h2>
          <p className="muted small">{t.readinessDetail}</p>
          <ul className="link-list panel flush">
            {tests.map((test) => (
              <LinkRow
                key={test.id}
                to={`/learn/test/${test.id}`}
                title={test.title}
                detail={testDetail(progress.rows.get(progressId.test(test.id)))}
              />
            ))}
            <LinkRow to="/learn/placement" title={t.placement} detail={t.placementDetail} />
          </ul>
        </section>

        {stories.length > 0 && (
          <section className="stack tight" aria-labelledby="learn-stories">
            <h2 className="section-title" id="learn-stories">
              {t.stories}
            </h2>
            {groups.map((group) => (
              <details
                key={group.key}
                className="story-group"
                open={group.key === levelKey(next?.unit.level) || groups.length === 1}
              >
                <summary className="field-label">
                  {t.levels[group.key] ?? group.key} · {t.storyCount(group.stories.length)}
                </summary>
                <ul className="link-list panel flush">
                  {group.stories.map((story) => (
                    <StoryRow
                      key={story.id}
                      story={story}
                      done={progress.rows.get(progressId.story(story.id))?.status === 'done'}
                    />
                  ))}
                </ul>
              </details>
            ))}
          </section>
        )}

        <section className="stack tight" aria-labelledby="learn-tools">
          <h2 className="section-title" id="learn-tools">
            {t.tools}
          </h2>
          <ul className="link-list panel flush">
            <LinkRow to="/dictionary" title={t.dictionary} detail={t.dictionaryDetail} />
            <LinkRow to="/read" title={t.reader} detail={t.readerDetail} />
            <LinkRow to="/practice/lookalikes" title={t.lookAlikes} detail={t.lookAlikesDetail} />
            <LinkRow to="/tones" title={t.tones} detail={t.tonesDetail} />
            <LinkRow to="/speak" title={t.shadowing} detail={t.shadowingDetail} />
            <LinkRow to="/clips" title={t.clips} detail={t.clipsDetail} />
          </ul>
        </section>
      </div>

      <p className="learn-foot">
        <Link className="btn ghost" to="/me">
          {t.changeAnswers}
        </Link>
      </p>
    </main>
  );
}
