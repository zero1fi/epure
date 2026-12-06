'use client';

/** Building blocks of the procedural parts. All dimensions are in millimetres. */
import { RoundedBox } from '@react-three/drei';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { DataTexture, Object3D, RepeatWrapping, RGBAFormat, type InstancedMesh } from 'three';

/** Millimetres to scene units. */
export const U = 0.01;

export type V = [number, number, number];

export const mm = (v: V): V => [v[0] * U, v[1] * U, v[2] * U];

export const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export interface Surface {
  color: string;
  metal?: number;
  rough?: number;
  glow?: string | null;
}

export function Material({ color, metal = 0.5, rough = 0.5, glow }: Surface) {
  return (
    <meshStandardMaterial
      color={glow ?? color} metalness={glow ? 0 : metal} roughness={glow ? 1 : rough}
      emissive={glow ?? '#000000'} emissiveIntensity={glow ? 1.6 : 0}
    />
  );
}

export function Box({ size, position = [0, 0, 0], rotation, radius = 0, ...surface }: Surface & {
  size: V; position?: V; rotation?: V; radius?: number;
}) {
  const args = mm(size);
  return radius ? (
    <RoundedBox
      args={args} position={mm(position)} rotation={rotation} smoothness={3} castShadow receiveShadow
      radius={Math.min(radius * U, Math.min(...args) / 2.1)}
    >
      <Material {...surface} />
    </RoundedBox>
  ) : (
    <mesh position={mm(position)} rotation={rotation} castShadow receiveShadow>
      <boxGeometry args={args} />
      <Material {...surface} />
    </mesh>
  );
}

/** Cylinder whose axis follows `axis`. */
export function Rod({ radius, length, position = [0, 0, 0], axis = 'y', segments = 20, ...surface }: Surface & {
  radius: number; length: number; position?: V; axis?: 'x' | 'y' | 'z'; segments?: number;
}) {
  const rotation: V = axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
  return (
    <mesh position={mm(position)} rotation={rotation} castShadow>
      <cylinderGeometry args={[radius * U, radius * U, length * U, segments]} />
      <Material {...surface} />
    </mesh>
  );
}

/** Many identical boxes in one draw call: fins, slats, contacts, capacitors. */
export function Repeat({ size, positions, ...surface }: Surface & { size: V; positions: V[] }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const at = new Object3D();
    positions.forEach((p, i) => {
      at.position.set(...mm(p));
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [positions]);
  return (
    <instancedMesh key={positions.length} ref={ref} args={[undefined, undefined, positions.length]} castShadow receiveShadow>
      <boxGeometry args={mm(size)} />
      <Material {...surface} />
    </instancedMesh>
  );
}

/** Alpha map of staggered round holes, painted in memory: nothing is downloaded. */
function holes(): DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  const centres = [[8, 8], [24, 24]];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const value = centres.some(([cx, cy]) => Math.hypot(x - cx!, y - cy!) < 6.5) ? 0 : 255;
      data.set([value, value, value, 255], (y * size + x) * 4);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/** Perforated sheet facing `axis`. */
export function Perforated({ width, height, position, axis, color }: {
  width: number; height: number; position: V; axis: 'x' | 'y' | 'z'; color: string;
}) {
  const map = useMemo(() => {
    const texture = holes();
    texture.repeat.set(width / 11, height / 11);
    return texture;
  }, [width, height]);
  const rotation: V = axis === 'x' ? [0, Math.PI / 2, 0] : axis === 'y' ? [-Math.PI / 2, 0, 0] : [0, 0, 0];
  return (
    <mesh position={mm(position)} rotation={rotation} raycast={() => null}>
      <planeGeometry args={[width * U, height * U]} />
      <meshStandardMaterial color={color} metalness={0.5} roughness={0.55} alphaMap={map} alphaTest={0.5} side={2} />
    </mesh>
  );
}
