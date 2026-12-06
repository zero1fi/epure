'use client';

/**
 * The opening: the example PC alone in the middle of the screen powers on and comes apart,
 * then glides to its place while the page opens around it. The PC is the very canvas of the
 * home page (Machine.tsx), only moved; this file holds the backdrop and the timing.
 */
import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { reducedMotion } from '../../lib/motion';
import { Wordmark } from '../Logo';
import styles from './intro.module.css';

/** loading: waiting for the first 3D picture. revealing: the page appears. */
export type IntroPhase = 'loading' | 'playing' | 'revealing' | 'done';

// Only ever set in the browser: coming back from the builder does not replay the opening.
let played = false;

export function useIntro(available: boolean, page: RefObject<HTMLElement | null>, stage: RefObject<HTMLElement | null>) {
  const [phase, setPhase] = useState<IntroPhase>(() => (available && !played ? 'loading' : 'done'));
  const active = phase === 'loading' || phase === 'playing';

  const start = useCallback(() => setPhase((p) => (p === 'loading' ? 'playing' : p)), []);
  const end = useCallback(() => setPhase((p) => (p === 'loading' || p === 'playing' ? 'revealing' : p)), []);

  // How far the stage is from the middle of the screen, and where the backdrop closes to.
  useLayoutEffect(() => {
    if (!active) return;
    // A link to a section, or animations turned off: straight to the page.
    if (reducedMotion() || location.hash) {
      setPhase('done');
      return;
    }
    history.scrollRestoration = 'manual';
    scrollTo(0, 0);
    const place = () => {
      const slot = stage.current;
      const root = page.current;
      if (!slot || !root) return;
      // Offsets ignore the translation already applied: this is where the stage belongs.
      let left = slot.offsetWidth / 2;
      for (let el: HTMLElement | null = slot; el; el = el.offsetParent as HTMLElement | null) left += el.offsetLeft;
      root.style.setProperty('--dx', `${document.documentElement.clientWidth / 2 - left}px`);
      root.style.setProperty('--dy', `${(innerHeight - slot.offsetHeight) / 2}px`);
      root.style.setProperty('--cx', `${left}px`);
      root.style.setProperty('--cy', `${slot.offsetHeight / 2}px`);
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [active, page, stage]);

  useEffect(() => {
    if (!active) return;
    // Any gesture goes straight to the page.
    const events = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
    events.forEach((e) => addEventListener(e, end, { passive: true }));
    return () => events.forEach((e) => removeEventListener(e, end));
  }, [active, end]);

  useEffect(() => {
    if (phase === 'done') return;
    // The 3D view normally says when to move on; these delays cover a view that never comes.
    const wait = { loading: 7000, playing: 9000, revealing: 1300 }[phase];
    const timer = setTimeout(() => {
      if (phase === 'revealing') {
        played = true;
        setPhase('done');
      } else end();
    }, wait);
    return () => clearTimeout(timer);
  }, [phase, end]);

  return { phase, start, end };
}

export function Curtain({ phase }: { phase: IntroPhase }) {
  if (phase === 'done') return null;
  return (
    <div className={styles.curtain} data-phase={phase} aria-hidden="true">
      <p className={styles.brand}><Wordmark opening /></p>
      <p className={styles.hint}>{phase === 'loading' ? 'Préparation du montage…' : 'Cliquez pour passer'}</p>
    </div>
  );
}
