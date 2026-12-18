import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from './renderApp';

async function openSettings(name = 'Settings'): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name }));
}

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('supports direct links to the live translator', () => {
    renderApp('/translate');
    expect(screen.getByRole('heading', { level: 1, name: 'Live Translator' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start listening/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /live test/i })).toBeNull();
  });

  it('shows the app version in settings', async () => {
    renderApp('/translate');
    await openSettings();
    expect(screen.getByText(/Version \d+\.\d+\.\d+/)).toBeInTheDocument();
  });
});

describe('Interface language', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('offers English, Simplified and Traditional Chinese in settings', async () => {
    renderApp('/translate');
    await openSettings();
    expect(screen.getByRole('group', { name: /interface language/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '简体中文' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: '繁體中文' })).toBeInTheDocument();
  });

  it('switches the interface text and remembers the choice', async () => {
    const user = userEvent.setup();
    const { unmount } = renderApp('/translate');
    await openSettings();
    await user.click(screen.getByRole('button', { name: '简体中文' }));
    expect(screen.getByRole('heading', { level: 1, name: '实时翻译' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '设置' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '界面语言' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '开始收听' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('zh-Hans');
    unmount();

    renderApp('/translate');
    expect(screen.getByRole('heading', { level: 1, name: '实时翻译' })).toBeInTheDocument();
    await openSettings('设置');
    await user.click(screen.getByRole('button', { name: '繁體中文' }));
    expect(screen.getByRole('heading', { level: 1, name: '即時翻譯' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('zh-Hant');
    await user.click(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Live Translator' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
  });

  it('starts in Chinese when the browser is set to Chinese', () => {
    const spy = vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['zh-HK', 'en']);
    renderApp('/translate');
    expect(screen.getByRole('heading', { level: 1, name: '即時翻譯' })).toBeInTheDocument();
    spy.mockRestore();
  });
});
