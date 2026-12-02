import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/ui/App';

async function openSettings(name = 'Settings'): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name }));
}

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('opens straight into the translator, with no test page to open first', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Live Translator' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start listening/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /live test/i })).toBeNull();
  });

  it('shows the app version in settings', async () => {
    render(<App />);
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
    render(<App />);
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
    const { unmount } = render(<App />);
    await openSettings();
    await user.click(screen.getByRole('button', { name: '简体中文' }));
    expect(screen.getByRole('heading', { level: 1, name: '实时翻译' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '设置' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '界面语言' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '开始收听' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('zh-Hans');
    unmount();

    render(<App />);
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
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: '即時翻譯' })).toBeInTheDocument();
    spy.mockRestore();
  });
});
