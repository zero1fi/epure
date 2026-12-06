'use client';

import { CameraControls, ContactShadows } from '@react-three/drei';
import { Canvas, useFrame, useThree, type RootState } from '@react-three/fiber';
import type { PartKind, SceneLayout, ScenePart, Vec3 } from '@pcb/scene';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Vector3, type Group } from 'three';
import { CaseShell, Hoses, Part, U, type Look } from './parts';
import { StudioLights } from './StudioLights';
import styles from './viewer.module.css';

type ViewId = 'angle' | 'side' | 'front' | 'rear' | 'top' | 'inside';

/** Camera directions, and distance as a multiple of the largest case dimension. */
const viewpoints: Record<ViewId, { label: string; direction: Vec3; distance: number }> = {
  angle: { label: 'Trois quarts', direction: [0.55, 0.32, 0.77], distance: 2.65 },
  side: { label: 'Côté', direction: [0, 0, 1], distance: 2.5 },
  front: { label: 'Avant', direction: [1, 0.08, 0.02], distance: 2.5 },
  rear: { label: 'Arrière', direction: [-1, 0.08, 0.02], distance: 2.5 },
  top: { label: 'Dessus', direction: [0, 1, 0.02], distance: 2.5 },
  inside: { label: 'Intérieur', direction: [0.12, 0.08, 1], distance: 2 },
};

const groups: { id: string; label: string; kinds: PartKind[] }[] = [
  { id: 'board', label: 'Carte mère et processeur', kinds: ['motherboard', 'cpu', 'm2'] },
  { id: 'gpu', label: 'Carte graphique', kinds: ['gpu'] },
  { id: 'ram', label: 'Mémoire', kinds: ['ram'] },
  { id: 'cooling', label: 'Refroidissement', kinds: ['air-cooler', 'pump', 'radiator'] },
  { id: 'fans', label: 'Ventilateurs', kinds: ['fan'] },
  { id: 'psu', label: 'Alimentation et disques', kinds: ['psu', 'drive'] },
];

function Assembly({ layout, look, visible, exploded, conflicts, selected, onSelect }: {
  layout: SceneLayout; look: Look; visible: (part: ScenePart) => boolean; exploded: boolean;
  conflicts: Set<string>; selected: string | null; onSelect: (key: string) => void;
}) {
  const refs = useRef(new Map<string, Group>());
  const progress = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => { invalidate(); }, [exploded, layout, invalidate]);

  useFrame((_, delta) => {
    const target = exploded ? 1 : 0;
    const gap = target - progress.current;
    // Frames are rendered on demand: keep asking only while something moves.
    progress.current = Math.abs(gap) < 0.002 ? target : progress.current + gap * Math.min(1, delta * 7);
    for (const part of layout.parts) {
      refs.current.get(part.key)?.position.set(
        ...(part.center.map((c, i) => (c + part.explode[i]! * progress.current) * U) as Vec3));
    }
    if (progress.current !== target) invalidate();
  });

  const pump = layout.parts.find((p) => p.kind === 'pump');
  const radiator = layout.parts.find((p) => p.kind === 'radiator');

  return (
    <>
      {layout.parts.filter(visible).map((part) => (
        <group
          key={part.key}
          ref={(g) => {
            if (g) refs.current.set(part.key, g);
            else refs.current.delete(part.key);
          }}
          position={part.center.map((c, i) => (c + part.explode[i]! * progress.current) * U) as Vec3}
        >
          <Part
            part={part} look={look} onSelect={onSelect} selected={selected === part.key}
            conflict={Boolean(part.productId && conflicts.has(part.productId))}
          />
        </group>
      ))}
      {pump && radiator && visible(pump) && visible(radiator) && !exploded && <Hoses from={pump} to={radiator} />}
    </>
  );
}

function CameraRig({ view, nonce, size }: { view: ViewId; nonce: number; size: Vec3 }) {
  const controls = useRef<CameraControls>(null);
  const first = useRef(true);
  const largest = Math.max(...size) * U;
  const aspect = useThree((s) => s.size.width / s.size.height);
  useEffect(() => {
    const { direction, distance } = viewpoints[view];
    // Step back on narrow screens so that the case stays whole.
    const d = largest * distance * Math.max(1, 0.95 / aspect);
    const p = new Vector3(...direction).normalize().multiplyScalar(d);
    void controls.current?.setLookAt(p.x, p.y, p.z, 0, 0, 0, !first.current);
    first.current = false;
  }, [view, nonce, largest, aspect]);
  return <CameraControls ref={controls} makeDefault minDistance={largest * 0.45} maxDistance={largest * 5} />;
}

interface Props {
  layout: SceneLayout;
  /** Ids of products involved in a confirmed incompatibility. */
  conflicts: Set<string>;
  hasCase: boolean;
}

export default function Viewer3D({ layout, conflicts, hasCase }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const three = useRef<RootState | null>(null);
  const [view, setView] = useState<ViewId>('angle');
  const [nonce, setNonce] = useState(0);
  const [exploded, setExploded] = useState(false);
  const [glass, setGlass] = useState(true);
  const [shell, setShell] = useState(true);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [light, setLight] = useState(1);
  const [color, setColor] = useState('#5b7cff');
  const [lit, setLit] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);

  const look: Look = { rgb: lit ? color : null };
  const hiddenKinds = new Set(groups.filter((g) => hidden.has(g.id)).flatMap((g) => g.kinds));
  const visible = (part: ScenePart) => !hiddenKinds.has(part.kind);
  const picked = layout.parts.find((p) => p.key === selected);
  const rgbParts = layout.parts.some((p) => p.rgb || p.kind === 'pump');
  const [, H] = layout.case.size;

  const go = (next: ViewId) => {
    setView(next);
    setNonce((n) => n + 1);
    if (next === 'inside') setGlass(false);
  };

  const toggle = (id: string) => setHidden((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  /** PNG of the current view, captioned so that it is never taken for an official render. */
  const download = () => {
    const state = three.current;
    if (!state) return;
    state.gl.render(state.scene, state.camera);
    const source = state.gl.domElement;
    const out = document.createElement('canvas');
    out.width = source.width;
    out.height = source.height;
    const ctx = out.getContext('2d')!;
    const theme = getComputedStyle(document.documentElement);
    ctx.fillStyle = theme.getPropertyValue('--bg').trim();
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(source, 0, 0);
    const size = Math.max(11, Math.round(out.width / 80));
    ctx.font = `${size}px system-ui, sans-serif`;
    ctx.fillStyle = theme.getPropertyValue('--muted').trim();
    ctx.fillText('Représentation approximative — pas un modèle officiel des fabricants', size, out.height - size);
    const link = document.createElement('a');
    link.download = 'mon-pc.png';
    link.href = out.toDataURL('image/png');
    link.click();
  };

  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.();
  };

  return (
    <div ref={root} className={styles.viewer}>
      <Canvas
        frameloop="demand"
        shadows="percentage"
        dpr={[1, 1.75]}
        camera={{ fov: 32, near: 0.1, far: 200, position: [5, 3, 8] }}
        gl={{ antialias: true, alpha: true }}
        onCreated={(state) => { three.current = state; }}
        onPointerMissed={() => setSelected(null)}
        aria-label="Vue 3D approximative de la configuration"
      >
        <StudioLights intensity={light} />
        {lit && rgbParts && <pointLight position={[0, 0.3, 0.2]} intensity={2.2} distance={5} color={color} />}

        {hasCase && shell && <CaseShell size={layout.case.size} glass={glass} look={layout.case.look} />}
        <Assembly
          layout={layout} look={look} visible={visible} exploded={exploded}
          conflicts={conflicts} selected={selected} onSelect={setSelected}
        />
        <ContactShadows
          key={`${layout.case.size.join()}-${hasCase}`} frames={1} position={[0, -(H / 2 + 15) * U, 0]}
          scale={14} blur={2.4} opacity={0.4} far={3}
        />
        <CameraRig view={view} nonce={nonce} size={layout.case.size} />
      </Canvas>

      <p className={styles.fidelity}>
        <strong>Approximation à l’échelle</strong>
        {hasCase ? (layout.case.measured ? 'Dimensions du boîtier issues du catalogue' : 'Gabarit de boîtier générique') : 'Sans boîtier'}
      </p>

      <div className={styles.views} role="group" aria-label="Points de vue">
        {(Object.keys(viewpoints) as ViewId[]).map((id) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => go(id)}>{viewpoints[id].label}</button>
        ))}
        <button type="button" onClick={() => go('angle')}>Réinitialiser</button>
      </div>

      <div className={styles.tools}>
        <button type="button" aria-pressed={exploded} onClick={() => setExploded(!exploded)}>Vue éclatée</button>
        <button type="button" aria-pressed={glass} onClick={() => setGlass(!glass)} disabled={!hasCase || !shell}>Vitre</button>
        <button type="button" aria-pressed={shell} onClick={() => setShell(!shell)} disabled={!hasCase}>Boîtier</button>
        <details className={styles.menu} name="viewer-menu">
          <summary>Affichage</summary>
          <div>
            {groups.map((g) => (
              <label key={g.id}>
                <input type="checkbox" checked={!hidden.has(g.id)} onChange={() => toggle(g.id)} /> {g.label}
              </label>
            ))}
          </div>
        </details>
        <details className={styles.menu} name="viewer-menu">
          <summary>Lumière</summary>
          <div>
            <label>
              Intensité
              <input type="range" min="0.3" max="1.8" step="0.1" value={light} onChange={(e) => setLight(Number(e.target.value))} />
            </label>
            <label><input type="checkbox" checked={lit} onChange={(e) => setLit(e.target.checked)} /> Éclairage RGB</label>
            <label>
              Couleur RGB
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} disabled={!lit} />
            </label>
            {!rgbParts && <small>Aucune pièce choisie n’est annoncée RGB.</small>}
          </div>
        </details>
        <button type="button" onClick={download}>Image</button>
        <button type="button" onClick={fullscreen}>Plein écran</button>
      </div>

      {picked && (
        <div className={styles.info} role="status">
          <strong>{picked.label}</strong>
          <span>{picked.size.map((v) => Math.round(v)).join(' × ')} mm dessinés</span>
          {picked.assumed.length > 0 && <span>Supposé : {picked.assumed.join(', ')}.</span>}
        </div>
      )}

      {layout.notes.length > 0 && (
        <details className={styles.notes}>
          <summary>Hypothèses ({layout.notes.length})</summary>
          <ul>{layout.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </details>
      )}
    </div>
  );
}
