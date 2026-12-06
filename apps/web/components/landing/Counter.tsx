'use client';

import { useEffect, useRef } from 'react';
import { reducedMotion } from '../../lib/motion';

/** Counts up when it comes into view. The real value is in the page from the start. */
export function Counter({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    let frame = 0;
    const show = (n: number) => { el.textContent = n.toLocaleString('fr-FR'); };
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      seen.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - start) / 1400));
        show(Math.round(value * (1 - (1 - t) ** 4)));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    seen.observe(el);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
      show(value);
    };
  }, [value]);

  return <span ref={ref}>{value.toLocaleString('fr-FR')}</span>;
}
