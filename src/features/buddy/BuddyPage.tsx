import { useState, type JSX } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settings';
import { SLOTS, type Outfit, type Slot, type WardrobeItem } from '../../content/wardrobe';
import { db } from '../../data/db';
import { PageHeader, PillField, Pills } from '../../design/controls';
import { ruleProgress } from '../../engines/rewards/rules';
import { useLocale } from '../../i18n/context';
import { useTalkMessages } from '../talk/messages';
import { Buddy } from './Buddy';
import { WARDROBE, itemOf, saveOutfit, useBuddy, type BuddyState } from './buddyData';
import { NewUnlocks } from './NewUnlocks';
import { ruleLink, ruleText } from './ruleText';
import { useBuddyPack } from './useBuddyPack';
import '../../design/learn.css';
import './buddy.css';

type Tab = Slot | 'look';

/** Slots that can be left empty. Hair, a top and a place are always worn. */
const OPTIONAL: ReadonlySet<Slot> = new Set(['hat', 'glasses', 'ears', 'neck', 'pin']);

function Swatches({
  label,
  colours,
  value,
  onChange,
}: {
  label: string;
  colours: readonly string[];
  value: string;
  onChange: (colour: string) => void;
}): JSX.Element {
  const t = useTalkMessages().buddy;
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="buddy-swatches" role="group" aria-label={label}>
        {colours.map((colour, index) => (
          <button
            key={colour}
            type="button"
            className="buddy-swatch"
            style={{ background: colour }}
            aria-pressed={value === colour}
            aria-label={t.colour(index + 1)}
            onClick={() => {
              onChange(colour);
            }}
          />
        ))}
      </div>
    </div>
  );
}

function ItemTile({
  item,
  state,
  worn,
  onWear,
}: {
  item: WardrobeItem;
  state: BuddyState;
  worn: boolean;
  onWear: () => void;
}): JSX.Element {
  const t = useTalkMessages().buddy;
  const locale = useLocale();
  const name = item.name[locale];
  const swatch = item.colour ?? (item.slot === 'hair' ? state.outfit.hair : undefined);
  if (!state.unlocked.has(item.id) && item.unlock) {
    const progress = ruleProgress(item.unlock, state.input);
    return (
      <li className="buddy-tile locked">
        <span className="buddy-tile-head">
          <span className="buddy-lock" aria-hidden="true">
            🔒
          </span>
          <span className="field-label">{t.locked(name)}</span>
        </span>
        <span className="muted small">{ruleText(item.unlock, t)}</span>
        {progress.total > 1 && (
          <span
            className="meter"
            role="progressbar"
            aria-label={t.progress(progress.done, progress.total)}
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.done}
          >
            <span style={{ width: `${String((100 * progress.done) / progress.total)}%` }} />
          </span>
        )}
        <Link className="btn ghost small-btn" to={ruleLink(item.unlock, state.input.progress)}>
          {t.go}
        </Link>
      </li>
    );
  }
  return (
    <li className="buddy-tile">
      <button type="button" className="buddy-tile-button" aria-pressed={worn} onClick={onWear}>
        {swatch !== undefined && (
          <span className="buddy-dot" style={{ background: swatch }} aria-hidden="true" />
        )}
        <span className="field-label">{name}</span>
        {worn && <span className="chip mastered">{t.wearing}</span>}
      </button>
    </li>
  );
}

function Wardrobe({ state }: { state: BuddyState }): JSX.Element {
  const t = useTalkMessages();
  const settings = useSettings();
  const pack = useBuddyPack();
  const [tab, setTab] = useState<Tab>('top');
  const [outfit, setOutfit] = useState<Outfit>(state.outfit);
  const [saved, setSaved] = useState(false);

  const change = (next: Outfit): void => {
    setOutfit(next);
    setSaved(false);
    void saveOutfit(db(), next).then(
      () => {
        setSaved(true);
      },
      () => undefined,
    );
  };
  const wear = (slot: Slot, id: string | undefined): void => {
    const items = Object.fromEntries(
      Object.entries(outfit.items).filter(([key]) => key !== slot),
    ) as Outfit['items'];
    change({ ...outfit, items: id === undefined ? items : { ...items, [slot]: id } });
  };
  const items = WARDROBE.items.filter((item) => item.slot === tab);
  const earned = WARDROBE.items.filter((item) => state.unlocked.has(item.id)).length;
  const mode = settings.buddy === '3d' && pack === 'ready' ? '3d' : '2d';

  return (
    <>
      <NewUnlocks fresh={state.fresh} />
      <div className="buddy-wardrobe">
        <div className="stack tight buddy-preview">
          <Buddy
            outfit={outfit}
            itemOf={itemOf}
            mood="idle"
            speech={null}
            mode={mode}
            turntable={mode === '3d'}
            label={t.talk.buddyLabel}
          />
          {mode === '3d' && <p className="muted small">{t.buddy.turntable}</p>}
          <p className="muted small" role="status">
            {t.buddy.meTileDetail(earned, WARDROBE.items.length)}
            {saved && ` · ${t.buddy.saved}`}
          </p>
          <PillField
            label={t.buddy.show}
            value={settings.buddy}
            options={[
              { value: '3d' as const, label: t.buddy.modes['3d'] },
              { value: '2d' as const, label: t.buddy.modes['2d'] },
              { value: 'off' as const, label: t.buddy.modes.off },
            ]}
            onChange={(buddy) => {
              settings.update({ buddy });
            }}
          />
          {settings.buddy === '3d' && pack === 'missing' && (
            <p className="muted small">
              {t.talk.needs3d} <Link to="/me/offline">{t.talk.offline}</Link>
            </p>
          )}
        </div>
        <div className="stack buddy-choices">
          <div className="buddy-slots">
            <Pills
              label={t.buddy.title}
              value={tab}
              options={[
                ...SLOTS.map((slot) => ({ value: slot, label: t.buddy.slots[slot] })),
                { value: 'look' as const, label: t.buddy.skin },
              ]}
              onChange={setTab}
            />
          </div>
          {tab === 'look' ? (
            <div className="stack">
              <Swatches
                label={t.buddy.skin}
                colours={WARDROBE.skins}
                value={outfit.skin}
                onChange={(skin) => {
                  change({ ...outfit, skin });
                }}
              />
              <Swatches
                label={t.buddy.eyes}
                colours={WARDROBE.eyes}
                value={outfit.eyes}
                onChange={(eyes) => {
                  change({ ...outfit, eyes });
                }}
              />
              <Swatches
                label={t.buddy.hairColour}
                colours={WARDROBE.hairColours}
                value={outfit.hair}
                onChange={(hair) => {
                  change({ ...outfit, hair });
                }}
              />
            </div>
          ) : (
            <ul className="buddy-tiles" aria-label={t.buddy.slots[tab]}>
              {OPTIONAL.has(tab) && (
                <li className="buddy-tile">
                  <button
                    type="button"
                    className="buddy-tile-button"
                    aria-pressed={outfit.items[tab] === undefined}
                    onClick={() => {
                      wear(tab, undefined);
                    }}
                  >
                    <span className="field-label">{t.buddy.none}</span>
                  </button>
                </li>
              )}
              {items.map((item) => (
                <ItemTile
                  key={item.id}
                  item={item}
                  state={state}
                  worn={outfit.items[tab] === item.id}
                  onWear={() => {
                    wear(tab, item.id);
                  }}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

export default function BuddyPage(): JSX.Element {
  const { buddy: t, talk } = useTalkMessages();
  const state = useBuddy();
  return (
    <main className="page buddy-page">
      <p>
        <Link to="/me">← {t.back}</Link>
      </p>
      <PageHeader title={t.title} lead={t.lead} />
      {state ? <Wardrobe state={state} /> : <div aria-busy="true" />}
      <p>
        <Link className="btn ghost" to="/talk">
          {talk.learnCard}
        </Link>
      </p>
    </main>
  );
}
