'use client';

/** Central zone: the 3D view and the measured clearances. */
import type { Report } from '@pcb/compat';
import type { Build } from '@pcb/domain';
import { layoutBuild } from '@pcb/scene';
import dynamic from 'next/dynamic';
import { Component, useMemo, useState, type ReactNode } from 'react';
import { Workbench } from './Workbench';
import styles from './configurator.module.css';

const Viewer3D = dynamic(() => import('./three/Viewer3D'), {
  ssr: false,
  loading: () => <p className={styles.stageMessage}>Chargement de la vue 3D…</p>,
});

/** Shown when WebGL is unavailable or the scene fails to render. */
class ViewerBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed
      ? <p className={styles.stageMessage}>La vue 3D ne peut pas s’afficher sur cet appareil (WebGL indisponible). Les cotes restent consultables.</p>
      : this.props.children;
  }
}

export function Stage({ build, report }: { build: Build; report: Report }) {
  const [mode, setMode] = useState<'3d' | 'sizes'>('3d');
  const layout = useMemo(() => layoutBuild(build), [build]);
  const conflicts = useMemo(
    () => new Set(report.findings.filter((f) => f.status === 'incompatible').flatMap((f) => f.parts)),
    [report],
  );
  const empty = !build.case && !layout.parts.length;

  return (
    <div className={styles.stage}>
      <div className={styles.stageTabs} role="group" aria-label="Affichage central">
        <button type="button" aria-pressed={mode === '3d'} onClick={() => setMode('3d')}>Vue 3D</button>
        <button type="button" aria-pressed={mode === 'sizes'} onClick={() => setMode('sizes')}>Cotes</button>
      </div>
      <div className={styles.stageBody}>
        {mode === 'sizes' ? <Workbench build={build} />
          : empty ? <p className={styles.stageMessage}>Choisissez un boîtier ou un composant pour le voir apparaître ici.</p>
            : (
              <ViewerBoundary>
                <Viewer3D layout={layout} conflicts={conflicts} hasCase={Boolean(build.case)} />
              </ViewerBoundary>
            )}
      </div>
    </div>
  );
}
