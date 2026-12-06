'use client';

/** Tower coolers with their heat pipes, radiators, pump heads and the hoses between them. */
import type { ScenePart } from '@pcb/scene';
import { useMemo } from 'react';
import { CubicBezierCurve3, CurvePath, LineCurve3, QuadraticBezierCurve3, Vector3 } from 'three';
import { Fan } from './Fan';
import { Box, Material, mm, range, Repeat, Rod, U, type V } from './shared';

/**
 * A U-shaped pipe: down one fin stack, through the base, up the other (or back, for one stack).
 * Built from straight runs and corner arcs, so that it cannot overshoot.
 */
function pipeCurve(from: number, to: number, y: number, base: number, top: number) {
  const bend = Math.min(14, Math.abs(to - from) / 2 - 0.5);
  const v = (x: number, z: number) => new Vector3(x * U, y * U, z * U);
  const side = Math.sign(to - from);
  const path = new CurvePath<Vector3>();
  path.add(new LineCurve3(v(from, top), v(from, base + bend)));
  path.add(new QuadraticBezierCurve3(v(from, base + bend), v(from, base), v(from + side * bend, base)));
  path.add(new LineCurve3(v(from + side * bend, base), v(to - side * bend, base)));
  path.add(new QuadraticBezierCurve3(v(to - side * bend, base), v(to, base), v(to, base + bend)));
  path.add(new LineCurve3(v(to, base + bend), v(to, top)));
  return path;
}

function HeatPipe({ from, to, y, base, top }: { from: number; to: number; y: number; base: number; top: number }) {
  const curve = useMemo(() => pipeCurve(from, to, y, base, top), [from, to, y, base, top]);
  return (
    <>
      <mesh castShadow>
        <tubeGeometry args={[curve, 90, 3 * U, 10, false]} />
        <Material color="#d19a6c" metal={0.95} rough={0.24} />
      </mesh>
      {[from, to].map((x) => (
        <Rod key={x} radius={3.2} length={3} position={[x, y, top + 1]} axis="z" color="#9ea6b0" metal={0.9} rough={0.3} />
      ))}
    </>
  );
}

export function AirCooler({ part }: { part: ScenePart }) {
  const [w, h, tall] = part.size;
  const twin = part.towers === 2;
  const fanThickness = twin ? 24 : 25;
  // Fin stacks follow each other along x, each with a fan on its front side.
  const stack = twin ? (w - 2 * fanThickness) / 2 : w - fanThickness - 8;
  const stacks = useMemo(
    () => (twin ? [-w / 2 + stack / 2, -w / 2 + stack * 1.5 + fanThickness] : [-w / 2 + stack / 2 + 4]),
    [twin, w, stack, fanThickness],
  );
  const bottom = -tall / 2 + Math.min(38, tall * 0.27);
  const top = tall / 2 - 6;
  const fins = Math.max(12, Math.floor((top - bottom) / 2.6));
  const positions = useMemo(
    () => stacks.flatMap((x) => range(fins).map((i): V => [x, 0, bottom + (i * (top - bottom)) / (fins - 1)])),
    [stacks, fins, bottom, top],
  );
  const base = -tall / 2 + 10;
  const fanSize = Math.min(120, h - 4, tall - 28);
  const fanZ = tall / 2 - fanSize / 2 - 6;
  const rows = twin ? [-30, -18, -6, 6, 18, 30] : [-24, -8, 8, 24];

  return (
    <>
      {/* Cold plate and the block that holds the pipes. */}
      <Box size={[40, 40, 4]} position={[0, -4, -tall / 2 + 2]} color="#c98f63" metal={0.95} rough={0.2} />
      <Box size={[42, h * 0.58, 9]} position={[0, 0, base]} color="#b9c0c9" metal={0.9} rough={0.28} radius={2} />
      {rows.map((y) => (
        <HeatPipe key={y} y={y} base={base} top={top} from={twin ? stacks[0]! : -14} to={twin ? stacks[1]! : 14} />
      ))}
      <Repeat size={[stack, h - 6, 0.7]} positions={positions} color="#c9ced6" metal={0.88} rough={0.34} />
      {stacks.map((x) => (
        <group key={x}>
          <Box size={[stack + 1, h - 5, 2.5]} position={[x, 0, top + 1]} color="#262a31" metal={0.75} rough={0.4} radius={1} />
          <Box size={[stack * 0.5, h * 0.4, 0.8]} position={[x, 0, top + 2.6]} color="#7d8591" metal={0.9} rough={0.28} />
          <Fan size={fanSize} thickness={fanThickness} axis="x" glow={null} position={[x + stack / 2 + fanThickness / 2, 0, fanZ]} />
        </group>
      ))}
    </>
  );
}

export function Radiator({ part }: { part: ScenePart }) {
  const [x, y, z] = part.size;
  const long = Math.max(x, y);
  const alongX = x === long;
  const thickness = alongX ? y : x;
  const core = long - 52;
  const fins = useMemo(
    () => range(Math.floor(core / 3.2)).map((i): V => {
      const at = -core / 2 + i * 3.2 + 1.6;
      return alongX ? [at, 0, 0] : [0, at, 0];
    }),
    [core, alongX],
  );
  const tank = (side: number): V => (alongX ? [side * (long / 2 - 13), 0, 0] : [0, side * (long / 2 - 13), 0]);
  return (
    <>
      <Repeat
        size={alongX ? [1, thickness - 3, z - 16] : [thickness - 3, 1, z - 16]} positions={fins}
        color="#4a505b" metal={0.8} rough={0.45}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box size={alongX ? [26, thickness, z] : [thickness, 26, z]} position={tank(side)} color="#16181d" metal={0.65} rough={0.45} radius={3} />
          <Box size={alongX ? [core + 4, thickness, 8] : [thickness, core + 4, 8]} position={[0, 0, side * (z / 2 - 4)]} color="#16181d" metal={0.65} rough={0.45} />
        </group>
      ))}
    </>
  );
}

export function Pump({ rgb, size: [w, h, d] }: { rgb: string | null; size: V }) {
  return (
    <>
      <Box size={[w * 0.9, h * 0.9, 12]} position={[0, 0, -d / 2 + 6]} color="#2a2e36" metal={0.7} rough={0.4} radius={5} />
      <Rod radius={w * 0.47} length={d - 12} position={[0, 0, 6]} axis="z" segments={44} color="#1a1d23" metal={0.75} rough={0.3} />
      <Rod radius={w * 0.38} length={1.5} position={[0, 0, d / 2 + 0.6]} axis="z" segments={44} color="#2d323b" metal={0.9} rough={0.18} />
      <mesh position={mm([0, 0, d / 2 + 1.4])}>
        <torusGeometry args={[w * 0.41 * U, 1.5 * U, 10, 56]} />
        <Material color="#5b626d" metal={0.8} glow={rgb} />
      </mesh>
      {[-14, 14].map((y) => <Rod key={y} radius={8} length={13} position={[w * 0.5, y, 4]} axis="x" color="#111317" metal={0.6} rough={0.45} />)}
    </>
  );
}

const up = new Vector3(0, 1, 0);

/** Two hoses leaving the pump fittings and entering one radiator tank from inside the case. */
export function Hoses({ from, to }: { from: ScenePart; to: ScenePart }) {
  const hoses = useMemo(() => [-1, 1].map((side) => {
    const [px, py, pz] = from.center;
    const [rx, ry, rz] = to.center;
    const start = new Vector3(px + from.size[0] / 2 + 6, py + side * 14, pz + 4);
    // Top or bottom radiators lie along x, front or rear ones along y.
    const flat = to.axis === 'y';
    const inward = flat ? new Vector3(0, -(Math.sign(ry) || 1), 0) : new Vector3(-(Math.sign(rx) || 1), 0, 0);
    const end = flat
      ? new Vector3(rx + to.size[0] / 2 - 13, ry + inward.y * (to.size[1] / 2), rz + side * 17)
      : new Vector3(rx + inward.x * (to.size[0] / 2), ry - to.size[1] / 2 + 13, rz + side * 17);
    const out = start.clone().add(new Vector3(80, side * 8, 34));
    const into = end.clone().addScaledVector(inward, 85);
    into.z += 20;
    const [a, b, c, d] = [start, out, into, end].map((v) => v.multiplyScalar(U)) as [Vector3, Vector3, Vector3, Vector3];
    const curve = new CubicBezierCurve3(a, b, c, d);
    return { curve, collars: [0, 1].map((t) => ({ at: curve.getPoint(t), along: curve.getTangent(t) })) };
  }), [from, to]);

  return hoses.map(({ curve, collars }, i) => (
    <group key={i}>
      <mesh castShadow>
        <tubeGeometry args={[curve, 64, 6 * U, 14, false]} />
        <Material color="#15171c" metal={0.2} rough={0.72} />
      </mesh>
      {/* Crimp collars, aligned with the hose where it leaves each fitting. */}
      {collars.map(({ at, along }, k) => (
        <mesh key={k} position={at} onUpdate={(m) => m.quaternion.setFromUnitVectors(up, along)}>
          <cylinderGeometry args={[7.4 * U, 7.4 * U, 12 * U, 18]} />
          <Material color="#6d7582" metal={0.9} rough={0.3} />
        </mesh>
      ))}
    </group>
  ));
}
