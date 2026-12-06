'use client';

/**
 * Procedural stand-ins for each kind of part. Overall sizes follow the layout; the
 * surface details are decorative and do not reproduce any real model.
 */
import { Edges } from '@react-three/drei';
import type { ScenePart } from '@pcb/scene';
import { useMemo } from 'react';
import { ExtrudeGeometry, Path, Shape as Outline } from 'three';
import { AirCooler, Pump, Radiator } from './Cooling';
import { Fan, roundedRect } from './Fan';
import { Box, Material, mm, range, Repeat, Rod, U, type V } from './shared';

export { CaseShell } from './Case';
export { Hoses } from './Cooling';
export { U } from './shared';

export interface Look {
  /** Hex colour, or null when lighting is off. */
  rgb: string | null;
}

function Motherboard({ size: [w, h, t], slots = 4 }: { size: V; slots?: number }) {
  const itx = w <= 175;
  const sx = (itx ? 78 : 98) - w / 2;
  const sy = h / 2 - (itx ? 68 : 82);
  const z = (v: number) => t / 2 + v / 2;
  const expansion = range(itx ? 1 : 4).map((i) => sy - (itx ? 82 : 80) - i * 40.6).filter((y) => y > -h / 2 + 10);
  // Same positions as the memory modules of the layout.
  const memory = range(slots).map((i) => (itx ? 134 : 166) + i * 10 - w / 2);
  const memoryY = h / 2 - 12 - 66.7;
  const vrmY = Math.min(h / 2 - 15, sy + 50);
  const details = useMemo(() => ({
    vrmTop: range(11).map((i): V => [sx - 36 + i * 7.2, vrmY, t / 2 + 24]),
    vrmSide: range(10).map((i): V => [sx - 46, sy - 28 + i * 7.4, t / 2 + 19]),
    caps: range(9).map((i): V => [sx - 32 + i * 8, sy + 35.5, t / 2 + 3.5]),
    chips: range(14).map((i): V => [-w / 2 + 52 + (i % 7) * 13, -h / 2 + 16 + Math.floor(i / 7) * 9, t / 2 + 1]),
    screws: [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b): V => [a * (w / 2 - 8), b * (h / 2 - 8), t / 2 + 0.4])),
  }), [sx, sy, vrmY, h, w, t]);

  return (
    <>
      <Box size={[w, h, t]} color="#14191f" metal={0.35} rough={0.55} />
      <Repeat size={[5, 5, 0.8]} positions={details.screws} color="#b9a15c" metal={0.9} rough={0.35} />
      {/* Rear I/O cover */}
      <Box size={[34, Math.min(150, h - 20), 36]} position={[-w / 2 + 19, h / 2 - Math.min(150, h - 20) / 2 - 6, z(36)]} color="#2f343d" metal={0.65} rough={0.34} radius={6} />
      <Box size={[4, Math.min(110, h - 60), 1.5]} position={[-w / 2 + 30, h / 2 - 70, t / 2 + 36.6]} color="#8e96a3" metal={0.9} rough={0.25} />
      {/* Power stage heatsinks: a bar and its fins */}
      <Box size={[82, 22, 18]} position={[sx, vrmY, z(18)]} color="#3b414b" metal={0.75} rough={0.35} radius={3} />
      <Repeat size={[3.6, 22, 12]} positions={details.vrmTop} color="#555d69" metal={0.85} rough={0.32} />
      {!itx && (
        <>
          <Box size={[16, 78, 14]} position={[sx - 46, sy + 5, z(14)]} color="#3b414b" metal={0.75} rough={0.35} radius={3} />
          <Repeat size={[16, 3.6, 10]} positions={details.vrmSide} color="#555d69" metal={0.85} rough={0.32} />
        </>
      )}
      <Repeat size={[5, 5, 5]} positions={details.caps} color="#7c8490" metal={0.9} rough={0.28} />
      {/* Processor socket */}
      <Box size={[58, 66, 2]} position={[sx, sy, z(2)]} color="#9ba3ae" metal={0.9} rough={0.3} radius={3} />
      {/* Memory slots and their latches */}
      {memory.map((x, i) => (
        <group key={i}>
          <Box size={[6.4, 142, 5]} position={[x, memoryY, z(5)]} color={i % 2 ? '#3a404a' : '#272b32'} metal={0.3} rough={0.5} />
          {[-1, 1].map((end) => <Box key={end} size={[7, 7, 9]} position={[x, memoryY + end * 72, z(9)]} color="#5a626e" metal={0.4} rough={0.45} />)}
        </group>
      ))}
      {/* Expansion slots, the first one reinforced */}
      {expansion.map((y, i) => (
        <group key={i}>
          <Box size={[90, 7.5, 9]} position={[-w / 2 + 90, y, z(9)]} color={i === 0 ? '#b3bac4' : '#262a31'} metal={i === 0 ? 0.9 : 0.35} rough={0.35} />
          <Box size={[86, 2, 0.6]} position={[-w / 2 + 90, y, t / 2 + 9.2]} color="#07080a" metal={0.1} />
        </group>
      ))}
      {/* M.2 cover and chipset heatsink */}
      {!itx && <Box size={[112, 22, 7]} position={[-w / 2 + 100, sy - 59, z(7)]} color="#464d58" metal={0.85} rough={0.3} radius={3} />}
      <Box size={[58, 58, 11]} position={[w / 2 - 55, -h / 2 + 62, z(11)]} color="#353b45" metal={0.8} rough={0.35} radius={8} />
      <Box size={[40, 4, 1]} position={[w / 2 - 55, -h / 2 + 62, t / 2 + 11.4]} rotation={[0, 0, 0.7]} color="#aab2bd" metal={0.9} rough={0.2} />
      {/* Power connectors and SATA ports */}
      <Box size={[10, 54, 13]} position={[w / 2 - 8, sy - 20, z(13)]} color="#0b0c0f" metal={0.1} rough={0.6} />
      <Box size={[22, 10, 12]} position={[-w / 2 + 56, h / 2 - 7, z(12)]} color="#0b0c0f" metal={0.1} rough={0.6} />
      {range(4).map((i) => <Box key={i} size={[12, 10, 8]} position={[w / 2 - 8, -h / 2 + 34 + i * 12, z(8)]} color="#20242b" metal={0.5} rough={0.45} />)}
      <Repeat size={[8, 5, 2]} positions={details.chips} color="#0d0f12" metal={0.3} rough={0.4} />
    </>
  );
}

/** Shroud of a graphics card: a plate with one round opening per fan. */
function shroudGeometry(length: number, height: number, fans: number, size: number, step: number) {
  const outline = new Outline();
  roundedRect(outline, length * U, height * U, 7 * U);
  for (const i of range(fans)) {
    const hole = new Path();
    hole.absarc((i - (fans - 1) / 2) * step * U, 0, (size / 2) * U, 0, Math.PI * 2, true);
    outline.holes.push(hole);
  }
  return new ExtrudeGeometry(outline, {
    depth: 7 * U, bevelEnabled: true, bevelSize: 0.8 * U, bevelThickness: 0.8 * U, bevelSegments: 2, curveSegments: 36,
  });
}

function Gpu({ part, look }: { part: ScenePart; look: Look }) {
  const [length, thickness, height] = part.size;
  const fans = length > 270 ? 3 : length > 190 ? 2 : 1;
  const fan = Math.min(height - 14, (length - 24) / fans - 4);
  const step = fan + 5;
  const bottom = -thickness / 2;
  const shroud = useMemo(() => shroudGeometry(length - 6, height - 4, fans, fan, step), [length, height, fans, fan, step]);
  const fins = useMemo(
    () => range(Math.floor((length - 24) / 3.4)).map((i): V => [-length / 2 + 14 + i * 3.4, -0.5, 0]),
    [length],
  );
  const gold = useMemo(
    () => range(30).map((i): V => [-length / 2 + 42 + i * 2.7, thickness / 2 - 4.6, -height / 2 - 2]),
    [length, thickness, height],
  );

  return (
    <>
      {/* Board, backplate, and the heatsink between them and the shroud */}
      <Box size={[length - 8, 1.8, height - 6]} position={[2, thickness / 2 - 4.6, 0]} color="#10241c" metal={0.3} rough={0.55} />
      <Box size={[length - 4, 2.6, height - 4]} position={[2, thickness / 2 - 1.3, 0]} color="#3d434e" metal={0.82} rough={0.3} radius={1} />
      <Box size={[length * 0.34, 0.6, 3]} position={[length * 0.12, thickness / 2 + 0.2, height * 0.16]} color="#aab2be" metal={0.9} rough={0.2} />
      <Repeat size={[1, Math.max(4, thickness - 17), height - 12]} positions={fins} color="#a9b1bc" metal={0.85} rough={0.35} />
      <mesh geometry={shroud} position={mm([2, bottom + 8, 0])} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <Material color="#2b3038" metal={0.65} rough={0.36} />
      </mesh>
      {range(fans).map((i) => (
        <Fan key={i} bare size={fan - 3} thickness={7} axis="y" glow={null} blade="#171a20" position={[(i - (fans - 1) / 2) * step + 2, bottom + 5, 0]} />
      ))}
      {/* Edge facing the window: accent bar and power socket */}
      <Box size={[length * 0.55, 4, 1.5]} position={[-8, bottom + 11, height / 2 - 1]} color="#b9c1cc" metal={0.9} rough={0.22} glow={part.rgb ? look.rgb : null} />
      <Box size={[22, 9, 7]} position={[length * 0.18, thickness / 2 - 9, height / 2 - 2]} color="#0a0b0e" metal={0.1} rough={0.6} />
      {/* Rear bracket with its outputs */}
      <Box size={[1.6, thickness + 8, height + 6]} position={[-length / 2 + 0.8, 0, 0]} color="#c2c8d1" metal={0.92} rough={0.28} />
      {[-30, -10, 10, 30].map((at) => <Box key={at} size={[2.4, 6, 15]} position={[-length / 2 + 0.6, thickness / 2 - 10, at]} color="#14161a" metal={0.3} />)}
      {/* Slot connector */}
      <Box size={[86, 1.8, 7]} position={[-length / 2 + 82, thickness / 2 - 4.6, -height / 2 - 1]} color="#10241c" metal={0.3} />
      <Repeat size={[1.8, 2.2, 4]} positions={gold} color="#d7b45a" metal={0.95} rough={0.25} />
    </>
  );
}

function Ram({ part, look }: { part: ScenePart; look: Look }) {
  const [w, long, height] = part.size;
  const glow = part.rgb ? look.rgb : null;
  const grooves = useMemo(() => range(5).map((i): V => [0, -26 + i * 13, -2]), []);
  return (
    <>
      {/* Board edge with contacts, then the heat spreader and its crest */}
      <Box size={[1.2, long, 6]} position={[0, 0, -height / 2 + 3]} color="#10241c" metal={0.3} />
      <Box size={[1.5, long - 14, 2]} position={[0, 0, -height / 2 + 1]} color="#d7b45a" metal={0.95} rough={0.25} />
      <Box size={[w - 1.6, long, height - 12]} position={[0, 0, -1]} color="#333943" metal={0.8} rough={0.32} radius={1.4} />
      <Repeat size={[w - 1, 3, height - 20]} positions={grooves} color="#555d69" metal={0.85} rough={0.3} />
      <Box size={[w - 1.6, long - 22, 5]} position={[0, 0, height / 2 - 4.5]} color="#8a929e" metal={0.85} rough={0.28} glow={glow} radius={1.5} />
      {[-1, 1].map((end) => <Box key={end} size={[w - 1.6, 9, 7]} position={[0, end * (long / 2 - 5), height / 2 - 5.5]} color="#333943" metal={0.8} rough={0.32} radius={1} />)}
    </>
  );
}

function Psu({ size: [l, h, w] }: { size: V }) {
  const r = Math.min(l, w) * 0.42;
  const sockets = useMemo(
    () => range(10).map((i): V => [l / 2 + 0.2, (i % 2 ? -1 : 1) * h * 0.18, -w / 2 + 18 + Math.floor(i / 2) * ((w - 36) / 4)]),
    [l, h, w],
  );
  return (
    <>
      <Box size={[l, h, w]} color="#22262d" metal={0.55} rough={0.45} radius={4} />
      {/* Fan grille: rings and spokes */}
      <Rod radius={r + 2} length={0.8} position={[0, h / 2 + 0.2, 0]} segments={48} color="#0d0f12" metal={0.3} rough={0.7} />
      {[1, 0.78, 0.56, 0.34].map((k) => (
        <mesh key={k} position={mm([0, h / 2 + 1, 0])} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r * k * U, 0.9 * U, 6, 56]} />
          <Material color="#8b939f" metal={0.9} rough={0.3} />
        </mesh>
      ))}
      {range(4).map((i) => <Box key={i} size={[r * 2, 1, 1.8]} position={[0, h / 2 + 1, 0]} rotation={[0, (i * Math.PI) / 4, 0]} color="#8b939f" metal={0.9} rough={0.3} />)}
      <Rod radius={r * 0.2} length={2} position={[0, h / 2 + 1.2, 0]} color="#2b3038" metal={0.8} rough={0.3} />
      {/* Side label plate, without any brand, and the modular sockets */}
      <Box size={[l * 0.6, h * 0.46, 0.8]} position={[0, 0, w / 2 + 0.3]} color="#3a404b" metal={0.75} rough={0.32} />
      <Box size={[l * 0.44, 2, 0.4]} position={[0, -h * 0.1, w / 2 + 0.9]} color="#aab2be" metal={0.9} rough={0.25} />
      <Repeat size={[1.2, 12, 15]} positions={sockets} color="#07080a" metal={0.1} rough={0.7} />
    </>
  );
}

function Shape({ part, look }: { part: ScenePart; look: Look }) {
  const [l, h, t] = part.size;
  switch (part.kind) {
    case 'motherboard': return <Motherboard size={part.size} slots={part.slots} />;
    case 'gpu': return <Gpu part={part} look={look} />;
    case 'ram': return <Ram part={part} look={look} />;
    case 'air-cooler': return <AirCooler part={part} />;
    case 'radiator': return <Radiator part={part} />;
    case 'pump': return <Pump rgb={look.rgb} size={part.size} />;
    case 'psu': return <Psu size={part.size} />;
    case 'fan': {
      const axis = part.axis ?? 'z';
      const i = { x: 0, y: 1, z: 2 }[axis];
      const across = part.size.filter((_, k) => k !== i);
      return <Fan size={Math.max(...across)} thickness={part.size[i]!} axis={axis} glow={part.rgb ? look.rgb : null} />;
    }
    case 'cpu': return (
      <>
        <Box size={[l, h, 2]} position={[0, 0, -2]} color="#1f4a35" metal={0.3} rough={0.55} />
        <Box size={[l - 7, h - 7, 4]} position={[0, 0, 1]} color="#c3c9d1" metal={0.95} rough={0.24} radius={2} />
      </>
    );
    case 'm2': return (
      <>
        <Box size={[l, h, 1]} position={[0, 0, -t / 2 + 0.5]} color="#10241c" metal={0.3} />
        <Box size={[l - 12, h - 2, t - 1]} position={[-2, 0, 0.5]} color="#4b525e" metal={0.85} rough={0.32} radius={1} />
      </>
    );
    case 'drive': return (
      <>
        <Box size={part.size} color="#8d949e" metal={0.85} rough={0.38} radius={2} />
        <Box size={[l * 0.66, 0.5, t * 0.6]} position={[0, h / 2 + 0.2, 0]} color="#262a32" metal={0.4} rough={0.5} />
      </>
    );
  }
}

export function Part({ part, look, conflict, selected, onSelect }: {
  part: ScenePart; look: Look; conflict: boolean; selected: boolean; onSelect: (key: string) => void;
}) {
  return (
    <group
      onClick={(e) => { e.stopPropagation(); onSelect(part.key); }}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      <Shape part={part} look={look} />
      {(conflict || selected) && (
        <mesh>
          <boxGeometry args={[(part.size[0] + 3) * U, (part.size[1] + 3) * U, (part.size[2] + 3) * U]} />
          <meshBasicMaterial transparent opacity={conflict ? 0.14 : 0} color="#ff6b6b" depthWrite={false} />
          <Edges color={conflict ? '#ff6b6b' : '#2a45dc'} />
        </mesh>
      )}
    </group>
  );
}
