'use client';

/**
 * The example PC of the home page. It plays the opening, then scrolling turns and disassembles it.
 * Frames are rendered only while something moves.
 */
import { ContactShadows } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { SceneLayout, Vec3 } from '@pcb/scene';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Group, MeshPhysicalMaterial, PointLight } from 'three';
import { reducedMotion } from '../../lib/motion';
import { CaseShell, Part, U, type Look } from '../three/parts';
import { StudioLights } from '../three/StudioLights';
import type { IntroPhase } from './Intro';

/** One pose per chapter of the page, interpolated while scrolling. */
const poses = [
  { explode: 0, yaw: -0.55, pitch: 0.12, glass: true },
  { explode: 1, yaw: -0.75, pitch: 0.22, glass: false },
  { explode: 0.45, yaw: -0.2, pitch: 0.1, glass: false },
  { explode: 0, yaw: 0.06, pitch: 0.04, glass: false },
  { explode: 0, yaw: -0.9, pitch: 0.18, glass: true },
];

interface MachineProps {
  layout: SceneLayout;
  position: RefObject<number>;
  intro: IntroPhase;
  /** First picture of the opening, then its last. */
  onStart: () => void;
  onEnd: () => void;
}

/** Length of the opening, in milliseconds of animation actually drawn. */
const OPENING_MS = 2900;

/** 0 before `from`, 1 after `to`, eased in between. */
const span = (t: number, from: number, to: number) => {
  const x = Math.max(0, Math.min(1, (t - from) / (to - from)));
  return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
};
const between = (a: number, b: number, k: number) => a + (b - a) * k;

const look: Look = { rgb: '#5b7cff' };
const nothing = () => {};

function Rig({ layout, position, intro, onStart, onEnd }: MachineProps) {
  const group = useRef<Group>(null);
  const parts = useRef(new Map<string, Group>());
  const glass = useRef<Group>(null);
  const pane = useRef<MeshPhysicalMaterial>(null);
  const light = useRef<PointLight>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const opening = intro === 'loading' || intro === 'playing';
  const [state] = useState(() => {
    const { yaw, pitch } = poses[0]!;
    // lift: how far the glass panel is off. zoom: camera distance. power: the inner light.
    return { current: opening
      ? { explode: 0, yaw: -1.05, pitch: 0.32, lift: 0, zoom: 0.8, power: 0 }
      : { explode: 0, yaw, pitch, lift: 0, zoom: 1, power: 1 } };
  });
  const clock = useRef(0);
  const settling = useRef(opening ? 0 : Infinity);
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const largest = Math.max(...layout.case.size) * U;
  // Far enough for the disassembled machine to stay in the frame.
  const distance = largest * 3.3 * Math.max(1, 0.95 / aspect);

  useEffect(() => {
    camera.position.set(0, 0, distance * state.current.zoom);
    camera.lookAt(0, 0, 0);
    invalidate();
  }, [camera, distance, intro, invalidate, state]);

  useEffect(() => {
    const still = reducedMotion();
    const move = (e: PointerEvent) => {
      if (still || e.pointerType !== 'mouse') return;
      pointer.current = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 };
      invalidate();
    };
    const scroll = () => invalidate();
    addEventListener('pointermove', move);
    addEventListener('scroll', scroll, { passive: true });
    return () => {
      removeEventListener('pointermove', move);
      removeEventListener('scroll', scroll);
    };
  }, [invalidate]);

  useFrame((_, delta) => {
    const at = Math.max(0, Math.min(poses.length - 1, position.current ?? 0));
    const s = state.current;
    // A long pause between two frames (loading, shaders) must not turn into a jump.
    const step = Math.min(delta, 1 / 15);
    let moving = false;

    if (opening) {
      if (clock.current === 0) onStart();
      clock.current += step * 1000;
      const t = clock.current;
      // Turn to face, power on, slide the glass off, come apart.
      s.yaw = between(-1.05, -0.4, span(t, 0, 1900)) - 0.25 * span(t, 1900, OPENING_MS);
      s.pitch = between(0.32, 0.16, span(t, 0, 1900));
      s.power = span(t, 350, 1000);
      s.lift = span(t, 950, 1800);
      s.explode = 1.1 * span(t, 1550, 2650);
      s.zoom = between(0.8, 1.02, span(t, 1300, 2650));
      if (t >= OPENING_MS) onEnd();
      moving = true;
    } else {
      const from = poses[Math.floor(at)]!;
      const to = poses[Math.ceil(at)]!;
      const mix = (a: number, b: number) => between(a, b, at - Math.floor(at));
      const target = {
        explode: mix(from.explode, to.explode),
        yaw: mix(from.yaw, to.yaw) + pointer.current.x * 0.35,
        pitch: mix(from.pitch, to.pitch) + pointer.current.y * 0.18,
        lift: 0,
        zoom: 1,
        power: 1,
      };
      // Slower just after the opening, while the machine reassembles into its place.
      const ease = step * (settling.current < 1400 ? 3 : 5);
      settling.current += step * 1000;
      for (const key of Object.keys(target) as (keyof typeof target)[]) {
        const gap = target[key] - s[key];
        if (Math.abs(gap) < 0.002) s[key] = target[key];
        else {
          s[key] += gap * ease;
          moving = true;
        }
      }
    }

    camera.position.z = distance * s.zoom;
    group.current?.rotation.set(s.pitch, s.yaw, 0);
    if (light.current) light.current.intensity = 2.4 * s.power;
    if (glass.current) {
      const width = layout.case.size[0] * U;
      glass.current.position.set(s.lift * width * 0.75, 0, s.lift * width * 0.45);
      glass.current.visible = opening ? s.lift < 0.98 : poses[Math.round(at)]!.glass;
    }
    // The panel catches the light while it slides, so that the gesture is seen.
    if (pane.current) pane.current.opacity = 0.09 + 0.3 * Math.sin(Math.PI * Math.min(1, s.lift));
    for (const part of layout.parts) {
      parts.current.get(part.key)?.position.set(
        ...(part.center.map((c, i) => (c + part.explode[i]! * s.explode) * U) as Vec3));
    }
    if (moving) invalidate();
  });

  return (
    <group ref={group}>
      <pointLight ref={light} position={[0, 0.3, 0.2]} distance={5} color={look.rgb!} />
      <CaseShell size={layout.case.size} glass={false} look={layout.case.look} />
      <group ref={glass}>
        <mesh position={[0, 0, (layout.case.size[2] / 2 - 1) * U]}>
          <boxGeometry args={[(layout.case.size[0] - 22) * U, (layout.case.size[1] - 22) * U, 3 * U]} />
          <meshPhysicalMaterial ref={pane} color="#b9cdf5" transparent opacity={0.09} roughness={0.04} clearcoat={1} depthWrite={false} />
        </mesh>
      </group>
      {layout.parts.map((part) => (
        <group
          key={part.key}
          ref={(g) => {
            if (g) parts.current.set(part.key, g);
            else parts.current.delete(part.key);
          }}
          position={part.center.map((c) => c * U) as Vec3}
        >
          <Part part={part} look={look} onSelect={nothing} selected={false} conflict={false} />
        </group>
      ))}
    </group>
  );
}

export default function Machine(props: MachineProps) {
  const [, height] = props.layout.case.size;
  // The canvas can miss its first measure and stay at 300 × 150 until a scroll: ask again once.
  useEffect(() => {
    const timer = setTimeout(() => dispatchEvent(new Event('resize')), 150);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ fov: 30, near: 0.1, far: 200 }}
      gl={{ antialias: true, alpha: true }}
      // The page scrolls through the model: it never takes the pointer.
      style={{ pointerEvents: 'none' }}
      aria-label="Représentation 3D approximative d’un PC d’exemple"
      role="img"
    >
      <StudioLights />
      <Rig {...props} />
      <ContactShadows frames={1} position={[0, -(height / 2 + 90) * U, 0]} scale={14} blur={3} opacity={0.35} far={4} />
    </Canvas>
  );
}
