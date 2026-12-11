import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeStorage } from '../testUtils';
import { applyTheme, currentTheme, initialTheme, THEME_KEY } from './theme';
import ThemeToggle from './ThemeToggle';

describe('initialTheme', () => {
  it('uses the saved choice over the device setting', () => {
    const store = fakeStorage();
    store.setItem(THEME_KEY, 'light');
    expect(initialTheme(store, true)).toBe('light');
  });

  it("follows the device when nothing valid is saved", () => {
    const store = fakeStorage();
    expect(initialTheme(store, true)).toBe('dark');
    store.setItem(THEME_KEY, 'purple');
    expect(initialTheme(store, false)).toBe('light');
    expect(initialTheme(undefined, true)).toBe('dark');
  });
});

describe('applyTheme', () => {
  it('sets data-theme on the page and saves the choice', () => {
    const store = fakeStorage();
    applyTheme('dark', store);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(store.getItem(THEME_KEY)).toBe('dark');
  });
});

describe('ThemeToggle', () => {
  it('switches dark mode on and off, saving each choice', () => {
    const store = fakeStorage();
    applyTheme('light');
    render(<ThemeToggle store={store} />);
    const button = screen.getByRole('button', { name: 'Dark mode' });
    expect(button.getAttribute('aria-pressed')).toBe('false');

    userEvent.click(button);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(store.getItem(THEME_KEY)).toBe('dark');

    userEvent.click(button);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(store.getItem(THEME_KEY)).toBe('light');
    expect(currentTheme()).toBe('light');
  });
});
