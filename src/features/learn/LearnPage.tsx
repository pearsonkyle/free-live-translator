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
import { COURSE } from './courseData';
import { Contents, PathMap } from './CourseMap';
import { useLearnMessages } from './messages';
import { Onboarding } from './Onboarding';
import { WordPicture } from './parts';
import { learnTrack, useLearnProgress } from './useLearn';
import { Buddy } from '../buddy/Buddy';
import { DEFAULT_OUTFIT, itemOf, useBuddy } from '../buddy/buddyData';
import { useTalkMessages } from '../talk/messages';
import '../../design/learn.css';

function LinkRow({
  to,
  title,
  detail,
}: {
  to: string;
  title: string;
  detail: string;
}): JSX.Element {
  return (
    <li>
      <Link className="link-row" to={to}>
        <span className="stack tight">
          <span className="field-label">{title}</span>
          <span className="muted small">{detail}</span>
        </span>
        <ChevronIcon />
      </Link>
    </li>
  );
}

/** The study buddy, inviting a conversation. Drawn flat here to keep Learn light. */
function TalkCard(): JSX.Element {
  const t = useTalkMessages().talk;
  const buddy = useBuddy();
  const show = useSettings((settings) => settings.buddy !== 'off');
  return (
    <Link className="panel talk-entry" to="/talk">
      {show && (
        <Buddy
          outfit={buddy?.outfit ?? DEFAULT_OUTFIT}
          itemOf={itemOf}
          mood="idle"
          speech={null}
          mode="2d"
          size="small"
          label={t.buddyLabel}
        />
      )}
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
          <span className="muted small">
            {story.lang === 'zh-HK'
              ? t.levels['cantonese']
              : story.level === 0
                ? t.levels['foundations']
                : `HSK ${String(story.level)}`}
            {done ? ` · ${t.done}` : ''}
          </span>
        </span>
        <ChevronIcon />
      </Link>
    </li>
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
  const tests = units.flatMap((unit) => testsAfter(COURSE, unit.id));
  const started = progress.done.size > 0;
  const testDetail = (row: ProgressRow | undefined): string =>
    row ? t.best(row.best ?? 0) : t.readinessDetail;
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
              <Link className="btn primary big" to={`/learn/${next.lesson.id}`}>
                {started ? t.resume : t.start}
              </Link>
            </div>
          ) : (
            <p>{t.allDone}</p>
          )}
        </section>
      )}

      <TalkCard />

      <section className="stack" aria-labelledby="course-title">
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
            <ul className="link-list panel flush">
              {stories.map((story) => (
                <StoryRow
                  key={story.id}
                  story={story}
                  done={progress.rows.get(progressId.story(story.id))?.status === 'done'}
                />
              ))}
            </ul>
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

      <p>
        <Link className="btn ghost" to="/me">
          {t.changeAnswers}
        </Link>
      </p>
    </main>
  );
}
