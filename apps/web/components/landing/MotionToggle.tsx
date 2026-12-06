'use client';

import { useEffect, useState } from 'react';
import { MOTION_KEY, reducedMotion } from '../../lib/motion';
import styles from './landing.module.css';

export function MotionToggle() {
  const [off, setOff] = useState<boolean>();

  useEffect(() => setOff(reducedMotion()), []);

  if (off === undefined) return null;

  const toggle = () => {
    try {
      if (off) localStorage.removeItem(MOTION_KEY);
      else localStorage.setItem(MOTION_KEY, 'off');
    } catch {
      return;
    }
    if (off) {
      // From the top again, so that the opening is seen.
      history.scrollRestoration = 'manual';
      history.replaceState(null, '', location.pathname);
    }
    location.reload();
  };

  return (
    <button type="button" className={`glass ${styles.motion}`} onClick={toggle}>
      {off ? 'Activer les animations' : 'Désactiver les animations'}
    </button>
  );
}
