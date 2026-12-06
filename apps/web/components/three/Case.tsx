'use client';

/**
 * A tower shell: tray, rear panel with its openings, top and front dressed after the
 * product name, power supply cover, feet and tempered glass side.
 */
import type { CaseLook } from '@pcb/scene';
import { useMemo } from 'react';
import { Box, mm, Perforated, range, Repeat, Rod, U, type V } from './shared';

const tones = {
  black: { shell: '#23262d', inner: '#191c22', trim: '#3a404a', mesh: '#2c3038', wood: '#6b4528' },
  white: { shell: '#dfe2e8', inner: '#c8ccd4', trim: '#aab0ba', mesh: '#d4d8df', wood: '#c89b6a' },
};

export function CaseShell({ size: [d, h, w], glass, look }: { size: V; glass: boolean; look: CaseLook }) {
  const c = tones[look.tone];
  const t = 4;
  const post = 11;
  const x = d / 2;
  const y = h / 2;
  const z = w / 2;
  // Small cases have no room for a cover.
  const shroud = h >= 400;
  const cover = 100;

  const details = useMemo(() => ({
    covers: range(7).map((i): V => [-x + t + 0.6, y - 215 - i * 20.32, -z + 82]),
    exhaust: range(11).map((i): V => [-x + t + 0.4, y - 60 - i * 11, -z + 82]),
    slats: range(Math.floor((w - 24) / 13)).map((i): V => [x + 3, 4, -z + 18 + i * 13]),
    vents: range(14).map((i): V => [-x + 70 + i * 12, -y + cover + 6.6, z - 40]),
    grommets: range(3).map((i): V => [x - 150, y - 90 - i * 105, -z + t + 1]),
  }), [x, y, z, w]);

  const edge = { color: c.shell, metal: 0.6, rough: 0.42 };

  return (
    <>
      {/* Motherboard tray, floor and rear panel */}
      <Box size={[d, h, t]} position={[0, 0, -z + t / 2]} color={c.inner} metal={0.55} rough={0.55} />
      <Repeat size={[16, 62, 1.5]} positions={details.grommets} color="#0b0c0f" metal={0.1} rough={0.8} />
      <Box size={[d, t, w]} position={[0, -y + t / 2, 0]} {...edge} />
      <Box size={[t, h, w]} position={[-x + t / 2, 0, 0]} {...edge} />
      <Repeat size={[1.2, 14, 100]} positions={details.covers} color={c.trim} metal={0.85} rough={0.34} />
      <Repeat size={[0.8, 5, 104]} positions={details.exhaust} color="#08090b" metal={0.1} rough={0.9} />
      <Box size={[1.2, 150, 46]} position={[-x + t + 0.6, y - 100, -z + 36]} color={c.trim} metal={0.85} rough={0.34} />

      {/* Frame */}
      {([-1, 1] as const).flatMap((a) => ([-1, 1] as const).flatMap((b) => [
        <Box key={`y${a}${b}`} size={[post, h, post]} position={[a * (x - post / 2), 0, b * (z - post / 2)]} radius={3} {...edge} />,
        <Box key={`x${a}${b}`} size={[d, post, post]} position={[0, a * (y - post / 2), b * (z - post / 2)]} radius={3} {...edge} />,
        <Box key={`z${a}${b}`} size={[post, post, w]} position={[a * (x - post / 2), b * (y - post / 2), 0]} radius={3} {...edge} />,
      ]))}

      {/* Top: ventilated sheet, then the buttons and ports near the front */}
      <Perforated width={d - 80} height={w - 34} position={[-16, y - 2, 0]} axis="y" color={c.mesh} />
      <Box size={[52, 5, w]} position={[x - 26, y - 2.5, 0]} radius={2} {...edge} />
      <Rod radius={7} length={2.5} position={[x - 24, y + 1, z - 34]} segments={24} color={c.trim} metal={0.9} rough={0.25} />
      {[0, 1, 2].map((i) => <Box key={i} size={[7, 1.5, 15]} position={[x - 24, y + 0.6, z - 62 - i * 22]} color="#0b0c0f" metal={0.2} />)}

      {/* Front */}
      {look.front === 'mesh' && (
        <>
          <Perforated width={w - 22} height={h - 40} position={[x + 2, 4, 0]} axis="x" color={c.mesh} />
          <Box size={[6, 26, w]} position={[x + 1, -y + 13, 0]} radius={2} {...edge} />
          <Box size={[6, 16, w]} position={[x + 1, y - 8, 0]} radius={2} {...edge} />
        </>
      )}
      {look.front === 'slats' && (
        <>
          <Perforated width={w - 22} height={h - 40} position={[x - 3, 4, 0]} axis="x" color={c.mesh} />
          <Repeat size={[8, h - 44, 7]} positions={details.slats} color={c.wood} metal={0.05} rough={0.62} />
          <Box size={[11, 22, w]} position={[x + 1.5, -y + 11, 0]} radius={2} {...edge} />
          <Box size={[11, 18, w]} position={[x + 1.5, y - 9, 0]} radius={2} {...edge} />
        </>
      )}
      {look.front === 'solid' && (
        <>
          <Box size={[8, h - 8, w - 6]} position={[x + 2, 0, 0]} color={c.shell} metal={0.7} rough={0.3} radius={5} />
          <Box size={[1, h - 70, 3]} position={[x + 6.2, 0, z - 26]} color={c.trim} metal={0.9} rough={0.2} />
        </>
      )}
      {look.front === 'glass' && (
        <mesh position={mm([x - 1.5, 0, 0])} raycast={() => null}>
          <boxGeometry args={[3 * U, (h - 2 * post) * U, (w - 2 * post) * U]} />
          <meshPhysicalMaterial color="#9fb6c8" transparent opacity={0.1} roughness={0.04} clearcoat={1} depthWrite={false} />
        </mesh>
      )}

      {/* Cover over the power supply, open at the front for a radiator */}
      {shroud && (
        <>
          <Box size={[d - 100, t, w - t - 6]} position={[-50, -y + cover + 4, 0]} color={c.inner} metal={0.6} rough={0.45} />
          <Repeat size={[5, 1, 48]} positions={details.vents} color="#08090b" metal={0.1} rough={0.9} />
          <Perforated width={d - 104} height={cover} position={[-50, -y + cover / 2 + 4, z - 14]} axis="z" color={c.mesh} />
        </>
      )}

      {/* Feet */}
      {([-1, 1] as const).flatMap((a) => ([-1, 1] as const).map((b) => (
        <Box key={`${a}${b}`} size={[44, 15, 24]} position={[a * (x - 42), -y - 7.5, b * (z - 26)]} color="#15171c" metal={0.35} rough={0.75} radius={6} />
      )))}

      {/* Tempered glass side and its thumb screws */}
      {glass && (
        <group>
          <mesh position={mm([0, 0, z - 1])} raycast={() => null}>
            <boxGeometry args={[(d - 2 * post) * U, (h - 2 * post) * U, 3 * U]} />
            <meshPhysicalMaterial color="#a9bfd4" transparent opacity={0.08} roughness={0.03} clearcoat={1} depthWrite={false} />
          </mesh>
          {([-1, 1] as const).flatMap((a) => ([-1, 1] as const).map((b) => (
            <Rod key={`${a}${b}`} radius={4.5} length={3} axis="z" position={[a * (x - 20), b * (y - 20), z + 1]} color={c.trim} metal={0.9} rough={0.25} />
          )))}
        </group>
      )}
    </>
  );
}
