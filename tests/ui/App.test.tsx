import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/ui/App';

describe('App', () => {
  it('renders the app title as the main heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Live Translator' })).toBeInTheDocument();
  });

  it('shows the app version', () => {
    render(<App />);
    expect(screen.getByText(/v\d+\.\d+\.\d+/)).toBeInTheDocument();
  });

  it('reports online/offline status', () => {
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent(/online|offline/i);
  });
});

describe('App navigation', () => {
  it('links to the live test', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: /open live test/i })).toHaveAttribute('href', '#spike');
  });
});

describe('Interface language', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('offers English, Simplified and Traditional Chinese at the top', () => {
    render(<App />);
    const group = screen.getByRole('group', { name: /interface language/i });
    expect(group).toBeInTheDocument();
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
    await user.click(screen.getByRole('button', { name: '简体中文' }));
    expect(screen.getByRole('heading', { level: 1, name: '实时翻译' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '打开实时测试' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '界面语言' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('zh-Hans');
    unmount();

    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: '实时翻译' })).toBeInTheDocument();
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
