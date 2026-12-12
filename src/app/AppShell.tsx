import type { JSX } from 'react';
import { NavLink, Outlet } from 'react-router';
import { AssistantLauncher } from '../features/assistant/AssistantLauncher';
import { FeedIcon, LearnIcon, MeIcon, ReviewIcon, TranslateIcon } from '../design/navIcons';
import { SyncStatus } from '../offline/SyncStatus';
import { useShellMessages } from './shellMessages';

/**
 * The frame around every page. One navigation, drawn as a rail down the left
 * on wide screens and as a tab bar along the bottom on phones.
 */
export function AppShell(): JSX.Element {
  const t = useShellMessages().nav;
  const tabs = [
    { to: '/', label: t.translate, icon: <TranslateIcon /> },
    { to: '/learn', label: t.learn, icon: <LearnIcon /> },
    { to: '/feed', label: t.feed, icon: <FeedIcon /> },
    { to: '/review', label: t.review, icon: <ReviewIcon /> },
    { to: '/me', label: t.me, icon: <MeIcon /> },
  ];
  return (
    <div className="shell">
      <nav className="appnav" aria-label={t.label}>
        <span className="brand" aria-hidden="true">
          <span lang="zh-Hans">学中文</span>
          <span className="brand-sub">{t.tagline}</span>
        </span>
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.to === '/'}>
            {tab.icon}
            <span>{tab.label}</span>
          </NavLink>
        ))}
        <SyncStatus />
        <span className="rail-foot">v{__APP_VERSION__}</span>
      </nav>
      <div className="shell-main">
        <Outlet />
      </div>
      <AssistantLauncher />
    </div>
  );
}
