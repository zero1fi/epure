/** Vertical list of the nine families, each marked once something is chosen in it. */
import type { Category } from '@pcb/domain';
import { categoryLabels, categoryOrder } from '../lib/labels';
import type { Selection } from '../lib/selection';
import styles from './configurator.module.css';

const icons: Record<Category, string> = {
  cpu: 'M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4',
  motherboard: 'M4 4h16v16H4zM7 7h6v6H7zM16 7v6M7 16h4M14 16h3',
  ram: 'M3 8h18v8H3zM6.5 11v2M10 11v2M14 11v2M17.5 11v2M6 16v2M18 16v2',
  gpu: 'M3 6v13M3 8h18v8H3M9 12a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0M17 11v2M6 16v2h8v-2',
  cooler: 'M5 5h14v14H5zM12 12c0-3 1-4 3-4 0 2-1 4-3 4ZM12 12c3 0 4 1 4 3-2 0-4-1-4-3ZM12 12c0 3-1 4-3 4 0-2 1-4 3-4ZM12 12c-3 0-4-1-4-3 2 0 4 1 4 3Z',
  storage: 'M4 5h16v14H4zM4 14h16M7 16.5h.01M10 16.5h.01',
  psu: 'M3 6h18v12H3zM12 12a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0-6.4 0M6 10h3M6 14h3',
  case: 'M6 3h12v18H6zM9 6h6M9 9h6M12 16.5h.01',
  fan: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 10.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3M12 10.5c-1-3 1-5 3-4M13.5 12c3-1 5 1 4 3M12 13.5c1 3-1 5-3 4M10.5 12c-3 1-5-1-4-3',
};

export const filledCategories = (s: Selection): Set<Category> => new Set(categoryOrder.filter((c) => {
  if (c === 'ram' || c === 'storage') return s[c].length > 0;
  if (c === 'fan') return s.fans.length > 0;
  return Boolean(s[c]);
}));

export function CategoryRail({ current, selection, onPick }: {
  current: Category; selection: Selection; onPick: (category: Category) => void;
}) {
  const filled = filledCategories(selection);
  return (
    <nav className={`glass ${styles.rail}`} aria-label="Catégories">
      {categoryOrder.map((c) => (
        <button key={c} type="button" aria-pressed={c === current} data-filled={filled.has(c)} onClick={() => onPick(c)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={icons[c]} />
          </svg>
          <span>{categoryLabels[c]}</span>
          {filled.has(c) && <i aria-label="déjà choisi" role="img">✓</i>}
        </button>
      ))}
    </nav>
  );
}
