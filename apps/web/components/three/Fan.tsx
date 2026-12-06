'use client';

/** Square frame with a round opening, curved blades and a hub. */
import { useMemo } from 'react';
import { ExtrudeGeometry, Path, Shape } from 'three';
import { Material, mm, range, U, type V } from './shared';

export function roundedRect(shape: Shape | Path, w: number, h: number, r: number) {
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
}

function frameGeometry(size: number, thickness: number) {
  const shape = new Shape();
  roundedRect(shape, size * U, size * U, size * 0.08 * U);
  const opening = new Path();
  opening.absarc(0, 0, size * 0.46 * U, 0, Math.PI * 2, true);
  shape.holes.push(opening);
  const corner = size * 0.43 * U;
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const screw = new Path();
    screw.absarc(x! * corner, y! * corner, size * 0.022 * U, 0, Math.PI * 2, true);
    shape.holes.push(screw);
  }
  const geometry = new ExtrudeGeometry(shape, { depth: thickness * U, bevelEnabled: false, curveSegments: 28 });
  geometry.translate(0, 0, (-thickness / 2) * U);
  return geometry;
}

function bladeGeometry(r: number) {
  const s = r * U;
  const shape = new Shape();
  shape.moveTo(-0.1 * s, 0.26 * s);
  shape.bezierCurveTo(-0.34 * s, 0.5 * s, -0.3 * s, 0.82 * s, -0.04 * s, 0.96 * s);
  shape.quadraticCurveTo(0.3 * s, 0.98 * s, 0.46 * s, 0.82 * s);
  shape.bezierCurveTo(0.2 * s, 0.68 * s, 0.1 * s, 0.46 * s, 0.16 * s, 0.24 * s);
  shape.closePath();
  return new ExtrudeGeometry(shape, { depth: 0.8 * U, bevelEnabled: false, curveSegments: 12 });
}

/** A fan facing +z, then turned towards its axis. */
export function Fan({ size, thickness, axis, glow, position = [0, 0, 0], blade = '#5d6672', bare = false }: {
  size: number; thickness: number; axis: 'x' | 'y' | 'z'; glow: string | null; position?: V; blade?: string;
  /** No square frame: fans set into a graphics card shroud. */
  bare?: boolean;
}) {
  const rotation: V = axis === 'x' ? [0, Math.PI / 2, 0] : axis === 'y' ? [-Math.PI / 2, 0, 0] : [0, 0, 0];
  const r = size * 0.45;
  const geometries = useMemo(
    () => ({ frame: frameGeometry(size, thickness), blade: bladeGeometry(r) }),
    [size, thickness, r],
  );
  const blades = size > 100 ? 9 : 11;
  return (
    <group position={mm(position)} rotation={rotation}>
      {!bare && (
        <mesh geometry={geometries.frame} castShadow receiveShadow>
          <Material color="#23262c" metal={0.2} rough={0.62} />
        </mesh>
      )}
      {range(blades).map((i) => (
        <group key={i} rotation={[0, 0, (i / blades) * Math.PI * 2]}>
          <mesh geometry={geometries.blade} rotation={[0, 0.42, 0]}>
            <Material color={blade} metal={0.15} rough={0.4} />
          </mesh>
        </group>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[r * 0.3 * U, r * 0.32 * U, thickness * 0.62 * U, 32]} />
        <Material color="#1b1e24" metal={0.6} rough={0.3} />
      </mesh>
      {/* Both faces get a hub cap and, for lit fans, a ring: a fan can be seen from either side. */}
      {([-1, 1] as const).map((s) => (
        <group key={s}>
          <mesh position={[0, 0, s * thickness * 0.33 * U]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[r * 0.2 * U, r * 0.2 * U, 0.8 * U, 28]} />
            <Material color="#8b939f" metal={0.85} rough={0.32} />
          </mesh>
          {glow && (
            <mesh position={[0, 0, s * (thickness / 2) * U]}>
              <torusGeometry args={[size * 0.47 * U, 1.6 * U, 8, 56]} />
              <Material color={glow} glow={glow} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}
