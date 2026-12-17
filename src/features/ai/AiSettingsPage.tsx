import type { JSX } from 'react';
import { Link } from 'react-router';
import { MAX_BROWSER_CONTEXT } from '../../ai/browser/catalog';
import { CONTEXT_SIZES, useAi } from '../../ai/config';
import { type ToolName, useAiMessages } from '../../ai/messages';
import { releaseBrowserEngine } from '../../ai/providers';
import { TOOL_SPECS } from '../../ai/toolspec';
import { useShellMessages } from '../../app/shellMessages';
import { PageHeader, PillField, Pills, Section, Toggle } from '../../design/controls';
import { BrowserSetup } from './BrowserSetup';
import { ServerSetup } from './ServerSetup';
import './ai.css';

function ToolSwitches(): JSX.Element {
  const t = useAiMessages();
  const ai = useAi();
  // The playground has its own, opt-in switch below.
  const tools = TOOL_SPECS.filter(
    (spec) => spec.place !== 'mcp' && spec.name !== 'make_playground',
  );
  return (
    <Section title={t.tools}>
      <span className="muted small">{t.toolsDetail}</span>
      <div className="ai-tools">
        {tools.map((spec) => (
          <Toggle
            key={spec.name}
            label={t.toolNames[spec.name as ToolName]}
            checked={!ai.disabledTools.includes(spec.name)}
            onChange={(on) => {
              const others = ai.disabledTools.filter((name) => name !== spec.name);
              ai.update({ disabledTools: on ? others : [...others, spec.name] });
            }}
          />
        ))}
      </div>
      <Toggle
        label={t.playground}
        detail={t.playgroundDetail}
        checked={ai.playground}
        onChange={(playground) => {
          ai.update({ playground });
        }}
      />
    </Section>
  );
}

/** Me → Settings → AI: where the model runs, how to reach it, and what it may do. */
export default function AiSettingsPage(): JSX.Element {
  const t = useAiMessages();
  const shell = useShellMessages().me;
  const ai = useAi();
  return (
    <main
      className={ai.provider === 'off' ? 'page narrow settings-page' : 'page split settings-page'}
    >
      <p className="back-link">
        <Link to="/me/settings">← {shell.settings}</Link>
      </p>
      <PageHeader title={t.title} lead={t.lead} />
      <div className="split-main">
        <Section title={t.where}>
          {/* The section title names these choices; saying it again above them is noise. */}
          <div className="field">
            <span className="muted small">{t.providerDetails[ai.provider]}</span>
            <Pills
              label={t.where}
              value={ai.provider}
              options={(['off', 'server', 'browser'] as const).map((value) => ({
                value,
                label: t.providers[value],
              }))}
              onChange={(provider) => {
                if (provider !== 'browser') {
                  void releaseBrowserEngine();
                }
                ai.update({ provider });
              }}
            />
          </div>
        </Section>
        {ai.provider === 'server' && <ServerSetup />}
        {ai.provider === 'browser' && <BrowserSetup />}
      </div>
      <div className="split-side">
        {ai.provider !== 'off' && (
          <Section title={t.context}>
            <PillField
              label={t.context}
              detail={t.contextDetail}
              value={
                ai.provider === 'browser' && ai.context > MAX_BROWSER_CONTEXT
                  ? MAX_BROWSER_CONTEXT
                  : ai.context
              }
              options={CONTEXT_SIZES.filter(
                (size) => ai.provider !== 'browser' || size <= MAX_BROWSER_CONTEXT,
              ).map((value) => ({
                value,
                label: `${String(value / 1024)}k`,
              }))}
              onChange={(context) => {
                ai.update({ context });
              }}
            />
            <Toggle
              label={t.thinking}
              detail={t.thinkingDetail}
              checked={ai.thinking}
              onChange={(thinking) => {
                ai.update({ thinking });
              }}
            />
            {ai.provider === 'server' &&
              (['image', 'audio'] as const).map((kind) => (
                <Toggle
                  key={kind}
                  label={t.serverMedia[kind]}
                  detail={t.serverMediaDetail[kind]}
                  checked={ai.serverMedia.includes(kind)}
                  onChange={(on) => {
                    ai.update({
                      serverMedia: (['image', 'audio'] as const).filter((each) =>
                        each === kind ? on : ai.serverMedia.includes(each),
                      ),
                    });
                  }}
                />
              ))}
          </Section>
        )}
        {ai.provider !== 'off' && <ToolSwitches />}
        <p className="muted small">{t.privacy}</p>
      </div>
    </main>
  );
}
