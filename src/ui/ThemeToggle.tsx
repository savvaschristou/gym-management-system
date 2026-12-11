import { useState } from 'react';
import type { JSX } from 'react';
import { applyTheme, currentTheme } from './theme';
import type { KeyValueStore, Theme } from './theme';

/** A button that switches between light and dark mode and remembers the choice. */
interface ThemeToggleProps {
  /** Where the choice is saved; usually window.localStorage. */
  store?: KeyValueStore;
}

export default function ThemeToggle({ store }: ThemeToggleProps): JSX.Element {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  const next: Theme = theme === 'dark' ? 'light' : 'dark';

  function toggle(): void {
    applyTheme(next, store);
    setTheme(next);
  }

  return (
    <button type="button" className="secondary theme-toggle" aria-pressed={theme === 'dark'} onClick={toggle}>
      Dark mode
    </button>
  );
}
