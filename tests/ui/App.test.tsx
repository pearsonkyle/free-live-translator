import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
  it('links to the speech test', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: /open speech test/i })).toHaveAttribute(
      'href',
      '#spike',
    );
  });
});
