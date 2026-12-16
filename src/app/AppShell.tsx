import type { JSX } from 'react';
import { useLayoutEffect, useSyncExternalStore } from 'react';

import { Link, Outlet, useLocation } from 'react-router';
import { AssistantLauncher } from '../features/assistant/AssistantLauncher';
import {
  FeedIcon,
  ExploreIcon,
  LearnIcon,
  MeIcon,
  ReviewIcon,
  TranslateIcon,
} from '../design/navIcons';
import { SyncStatus } from '../offline/SyncStatus';
import { useShellMessages } from './shellMessages';

const sidebar = '(min-width: 900px)';
function watchSidebar(change: () => void) {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const query = window.matchMedia(sidebar);
  query.addEventListener('change', change);
  return () => {
    query.removeEventListener('change', change);
  };
}
const sidebarVisible = () =>
  typeof window.matchMedia === 'function' && window.matchMedia(sidebar).matches;

/**
 * The frame around every page. One navigation, drawn as a rail down the left
 * on wide screens and as a tab bar along the bottom on phones.
 */
export function AppShell(): JSX.Element {
  const t = useShellMessages().nav;
  const { pathname } = useLocation();

  // A new route should never inherit the previous page's deep scroll position.
  useLayoutEffect(() => {
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
  }, [pathname]);
  const root = pathname.split('/')[1] ?? '';
  const wide = useSyncExternalStore(watchSidebar, sidebarVisible);
  const active =
    wide && root === 'feed'
      ? '/feed'
      : root === ''
        ? '/'
        : root === 'review'
          ? '/review'
          : ['me', 'about', 'notes'].includes(root)
            ? '/me'
            : ['learn', 'plan'].includes(root)
              ? '/learn'
              : '/explore';
  const tabs = [
    { to: '/', label: t.translate, icon: <TranslateIcon /> },
    { to: '/learn', label: t.learn, icon: <LearnIcon /> },
    ...(wide ? [{ to: '/feed', label: t.feed, icon: <FeedIcon /> }] : []),
    { to: '/explore', label: t.explore, icon: <ExploreIcon /> },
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
          <Link
            key={tab.to}
            to={tab.to}
            aria-current={
              active === tab.to ? (pathname === tab.to ? 'page' : 'location') : undefined
            }
          >
            {tab.icon}
            <span>{tab.label}</span>
          </Link>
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
