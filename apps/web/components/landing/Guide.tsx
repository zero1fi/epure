'use client';

import { useState, type KeyboardEvent } from 'react';
import { guide } from './content';
import styles from './sections.module.css';

/** What each family of parts does and what to look at before choosing it. */
export function Guide() {
  const [open, setOpen] = useState(0);
  const item = guide[open]!;

  const move = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (open + step + guide.length) % guide.length;
    setOpen(next);
    document.getElementById(`guide-tab-${next}`)?.focus();
  };

  return (
    <div className={styles.guide} data-reveal>
      <div role="tablist" aria-label="Familles de composants" className={styles.tabs} onKeyDown={move}>
        {guide.map((g, i) => (
          <button key={g.category} id={`guide-tab-${i}`} type="button" role="tab" aria-selected={i === open}
            aria-controls="guide-panel" tabIndex={i === open ? 0 : -1} onClick={() => setOpen(i)}>
            {g.name}
          </button>
        ))}
      </div>
      <div id="guide-panel" role="tabpanel" aria-labelledby={`guide-tab-${open}`} className={`glass ${styles.panel}`}>
        {/* The key replays the entrance each time another family is chosen. */}
        <div key={item.category}>
          <h3>{item.name}</h3>
          <p>{item.role}</p>
          <h4>À regarder avant d’acheter</h4>
          <ul>{item.look.map((l, i) => <li key={l} style={{ animationDelay: `${0.08 + i * 0.07}s` }}>{l}</li>)}</ul>
        </div>
      </div>
    </div>
  );
}
