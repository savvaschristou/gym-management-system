import type { JSX } from 'react';

/**
 * One headline number in a stats list (<dl className="stats">), labelled so
 * screen readers and tests can find it by name.
 */
export default function Stat({ label, value }: { label: string; value: string | number }): JSX.Element {
  return (
    <div role="group" aria-label={label}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
