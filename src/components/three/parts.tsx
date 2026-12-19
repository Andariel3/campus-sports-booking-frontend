import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { BRAND, useShowcase } from "./showcaseStore";
import { concreteTexture, cushionTexture, gravelTexture, useTextureSet, type PBRSet } from "./ProceduralTextures";

// Piese comune scenelor: straturile de bază, zonele selectabile și echipamentele.
// Coordonate: x pe lungime, z pe lățime, y în sus; (0, 0, 0) = centrul suprafeței de joc.

const WHITE = "#f8fafc";
const STEEL = "#9aa4b2";

/* ─────────────────────────── Straturi ─────────────────────────── */

/** Placă texturată (box) cu partea de sus la `top` */
export function Slab({
  size,
  top,
  thickness,
  set,
  color,
  roughness = 0.9,
  bumpScale = 1,
}: {
  size: [number, number];
  top: number;
  thickness: number;
  set?: PBRSet;
  color?: string;
  roughness?: number;
  bumpScale?: number;
}) {
  return (
    <mesh position={[0, top - thickness / 2, 0]} castShadow receiveShadow>
      <boxGeometry args={[size[0], thickness, size[1]]} />
      <meshStandardMaterial
        color={color ?? "#ffffff"}
        map={set?.map}
        bumpMap={set?.bumpMap}
        bumpScale={bumpScale}
        roughnessMap={set?.roughnessMap}
        roughness={roughness}
      />
    </mesh>
  );
}

/** Fundația: beton + pietriș de drenaj, cu țevi de drenaj perforate deasupra */
export function FoundationLayer({ size, top, pipes = 0 }: { size: [number, number]; top: number; pipes?: number }) {
  const concrete = useTextureSet(concreteTexture, []);
  const gravel = useTextureSet(gravelTexture, []);
  const pipeZ = useMemo(
    () => Array.from({ length: pipes }, (_, i) => -size[1] / 2 + ((i + 0.5) * size[1]) / pipes),
    [pipes, size]
  );
  return (
    <group>
      <Slab size={size} top={top - 0.22} thickness={0.32} set={concrete} roughness={0.95} />
      {pipes > 0 && <Slab size={[size[0] * 0.98, size[1] * 0.98]} top={top} thickness={0.22} set={gravel} bumpScale={3} />}
      {pipeZ.map((z) => (
        <mesh key={z} position={[0, top + 0.06, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, size[0] * 0.94, 16, 1, true]} />
          <meshStandardMaterial color="#4b5563" roughness={0.5} metalness={0.2} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

/** Perna elastică de sub suprafață (shock-pad / spumă) */
export function CushionLayer({ size, top, thickness = 0.16 }: { size: [number, number]; top: number; thickness?: number }) {
  const set = useTextureSet(cushionTexture, []);
  return <Slab size={size} top={top} thickness={thickness} set={set} roughness={1} />;
}

/** Plan transparent cu marcajele terenului */
export function MarkingsPlane({ size, texture, y = 0.012 }: { size: [number, number]; texture: THREE.Texture; y?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
      <planeGeometry args={size} />
      <meshStandardMaterial map={texture} transparent alphaTest={0.3} roughness={0.6} depthWrite={false} />
    </mesh>
  );
}

/* ─────────────────────────── Zone selectabile ─────────────────────────── */

export interface ZoneRect {
  id: string;
  /** [x0, z0, x1, z1] */
  rect: [number, number, number, number];
}

const rectCenter = (r: ZoneRect["rect"]): [number, number] => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];

/** Zonă evidențiată: opacitatea se apropie amortizat de țintă (aleasă > hover > nimic) */
function ZoneFill({ rect, active, hover, y }: { rect: ZoneRect["rect"]; active: boolean; hover: boolean; y: number }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const edge = useRef<THREE.LineBasicMaterial>(null);
  const w = rect[2] - rect[0];
  const d = rect[3] - rect[1];
  const [cx, cz] = rectCenter(rect);
  const outline = useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-w / 2, 0, -d / 2),
      new THREE.Vector3(w / 2, 0, -d / 2),
      new THREE.Vector3(w / 2, 0, d / 2),
      new THREE.Vector3(-w / 2, 0, d / 2),
      new THREE.Vector3(-w / 2, 0, -d / 2),
    ]);
    return g;
  }, [w, d]);
  useEffect(() => () => outline.dispose(), [outline]);
  useFrame((_, dt) => {
    const target = active ? 0.16 : hover ? 0.1 : 0;
    if (mat.current) mat.current.opacity = THREE.MathUtils.damp(mat.current.opacity, target, 10, dt);
    if (edge.current) edge.current.opacity = THREE.MathUtils.damp(edge.current.opacity, active ? 1 : hover ? 0.5 : 0, 10, dt);
  });
  return (
    <group position={[cx, y, cz]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial ref={mat} color={BRAND.highlight} transparent opacity={0} depthWrite={false} />
      </mesh>
      <lineLoop geometry={outline} renderOrder={3}>
        <lineBasicMaterial ref={edge} color={BRAND.primary} transparent opacity={0} depthWrite={false} />
      </lineLoop>
    </group>
  );
}

/**
 * Suprafața pe care se dă click pentru a alege o zonă. Un singur plan de lovire; zona se
 * alege după punctul atins (`pick`), ca zonele suprapuse (teren întreg / jumătăți) să meargă.
 */
export function ZoneSurface({
  size,
  zones,
  selected,
  onSelect,
  pick,
  y = 0.03,
}: {
  size: [number, number];
  zones: ZoneRect[];
  selected: string | null;
  onSelect: (id: string) => void;
  pick: (x: number, z: number) => string | null;
  y?: number;
}) {
  const s = useShowcase();
  const [hover, setHover] = useState<string | null>(null);

  // camera se apleacă ușor spre zona aleasă
  useEffect(() => {
    const z = zones.find((zz) => zz.id === selected);
    s.focus = z ? rectCenter(z.rect) : null;
  }, [selected, zones, s]);

  useEffect(() => () => void (document.body.style.cursor = ""), []);

  const local = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const p = e.eventObject.worldToLocal(e.point.clone());
    return pick(p.x, -p.y); // planul e rotit -90° pe X: y local = -z
  };

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, y, 0]}
        onPointerMove={(e) => {
          e.stopPropagation();
          const id = local(e);
          setHover(id);
          document.body.style.cursor = id ? "pointer" : "";
        }}
        onPointerOut={() => {
          setHover(null);
          document.body.style.cursor = "";
        }}
        onClick={(e) => {
          e.stopPropagation();
          const id = local(e);
          if (id) onSelect(id);
        }}
      >
        <planeGeometry args={size} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {zones.map((z) => (
        <ZoneFill key={z.id} rect={z.rect} active={z.id === selected} hover={z.id === hover && z.id !== selected} y={y - 0.005} />
      ))}
    </group>
  );
}

/* ─────────────────────────── Echipamente ─────────────────────────── */

function Post({ from, to, r = 0.06, color = WHITE }: { from: THREE.Vector3Tuple; to: THREE.Vector3Tuple; r?: number; color?: string }) {
  const { pos, quat, len } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return { pos: a.add(b).multiplyScalar(0.5), quat: q, len: dir.length() };
  }, [from, to]);
  return (
    <mesh position={pos} quaternion={quat} castShadow>
      <cylinderGeometry args={[r, r, len, 12]} />
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.3} />
    </mesh>
  );
}

/** Plasă: plan subdivizat randat ca wireframe */
function NetPanel({ w, h, seg = 0.18, position, rotation, color = "#e5e7eb", opacity = 0.55 }: {
  w: number;
  h: number;
  seg?: number;
  position: THREE.Vector3Tuple;
  rotation?: THREE.Vector3Tuple;
  color?: string;
  opacity?: number;
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[w, h, Math.max(1, Math.round(w / seg)), Math.max(1, Math.round(h / seg))]} />
      <meshBasicMaterial color={color} wireframe transparent opacity={opacity} />
    </mesh>
  );
}

/** Poartă (fotbal / handbal) cu plasă; `dir` = -1 la capătul din stânga, +1 la dreapta */
export function Goal({ x, dir, width, height, depth }: { x: number; dir: 1 | -1; width: number; height: number; depth: number }) {
  const hw = width / 2;
  const back = x + dir * depth;
  return (
    <group>
      <Post from={[x, 0, -hw]} to={[x, height, -hw]} />
      <Post from={[x, 0, hw]} to={[x, height, hw]} />
      <Post from={[x, height, -hw]} to={[x, height, hw]} />
      <Post from={[back, 0, -hw]} to={[back, height * 0.7, -hw]} r={0.025} color={STEEL} />
      <Post from={[back, 0, hw]} to={[back, height * 0.7, hw]} r={0.025} color={STEEL} />
      <NetPanel w={width} h={height * 0.75} position={[back, height * 0.375, 0]} rotation={[0, Math.PI / 2, 0]} />
      <NetPanel w={depth} h={height} position={[x + (dir * depth) / 2, height / 2, -hw]} />
      <NetPanel w={depth} h={height} position={[x + (dir * depth) / 2, height / 2, hw]} />
      <NetPanel w={depth} h={width} position={[x + (dir * depth) / 2, height, 0]} rotation={[-Math.PI / 2, 0, 0]} />
    </group>
  );
}

export function CornerFlag({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <Post from={[0, 0, 0]} to={[0, 1.5, 0]} r={0.02} color="#fde047" />
      <mesh position={[0.22 * Math.sign(-x || 1), 1.35, 0]} castShadow>
        <planeGeometry args={[0.42, 0.3]} />
        <meshStandardMaterial color="#ef4444" side={THREE.DoubleSide} roughness={0.8} />
      </mesh>
    </group>
  );
}

/** Stâlp de iluminat cu panou de LED-uri și con de lumină aditiv (efect volumetric discret) */
export function Floodlight({ position, aim, height = 14 }: { position: [number, number]; aim: [number, number]; height?: number }) {
  const cone = useRef<THREE.MeshBasicMaterial>(null);
  const [x, z] = position;
  const yaw = Math.atan2(aim[0] - x, aim[1] - z);
  const dist = Math.hypot(aim[0] - x, aim[1] - z);
  const pitch = Math.atan2(height, dist);
  useFrame(({ clock }) => {
    if (cone.current) cone.current.opacity = 0.07 + Math.sin(clock.elapsedTime * 1.3 + x) * 0.015;
  });
  return (
    <group position={[x, 0, z]}>
      <Post from={[0, 0, 0]} to={[0, height, 0]} r={0.16} color="#cbd5e1" />
      <group position={[0, height, 0]} rotation={[0, yaw, 0]}>
        <group rotation={[pitch, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[2.4, 1.2, 0.3]} />
            <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0, 0.16]}>
            <planeGeometry args={[2.2, 1]} />
            <meshStandardMaterial color="#ffffff" emissive="#fff7d6" emissiveIntensity={3} toneMapped={false} />
          </mesh>
          {/* conul de lumină: vârful la reflector, baza spre teren */}
          <mesh position={[0, 0, dist * 0.45]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[dist * 0.28, dist * 0.9, 32, 1, true]} />
            <meshBasicMaterial
              ref={cone}
              color="#fff4c2"
              transparent
              opacity={0.07}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Bancă de rezerve cu acoperiș transparent */
export function Dugout({ position, length = 5, facing = 1 }: { position: [number, number]; length?: number; facing?: 1 | -1 }) {
  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, facing === 1 ? 0 : Math.PI, 0]}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, 0.1, 0.5]} />
        <meshStandardMaterial color="#1e3a8a" roughness={0.6} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * length) / 2.2, 0.22, 0]} castShadow>
          <boxGeometry args={[0.08, 0.45, 0.45]} />
          <meshStandardMaterial color={STEEL} metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 0.5, -0.15]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.05, 1.05, length, 24, 1, true, 0, Math.PI]} />
        <meshPhysicalMaterial color="#bfdbfe" transparent opacity={0.35} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Panou de baschet cu stâlp, braț, panou de sticlă, inel și plasă */
export function BasketHoop({ x, dir }: { x: number; dir: 1 | -1 }) {
  const rimX = x - dir * 1.575; // centrul inelului la 1,575 m de linia de fund
  const boardX = x - dir * 1.2;
  return (
    <group>
      <Post from={[x + dir * 1.0, 0, 0]} to={[x + dir * 1.0, 3.4, 0]} r={0.1} color="#1f2937" />
      <Post from={[x + dir * 1.0, 3.3, 0]} to={[boardX, 3.3, 0]} r={0.06} color="#1f2937" />
      <mesh position={[boardX, 3.4, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <boxGeometry args={[1.8, 1.05, 0.03]} />
        <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.4} roughness={0.05} transmission={0} />
      </mesh>
      <mesh position={[boardX - dir * 0.02, 3.3, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.59, 0.45]} />
        <meshBasicMaterial color="#ffffff" wireframe />
      </mesh>
      <mesh position={[rimX, 3.05, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.23, 0.012, 8, 32]} />
        <meshStandardMaterial color="#ea580c" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[rimX, 2.82, 0]}>
        <cylinderGeometry args={[0.23, 0.15, 0.45, 12, 4, true]} />
        <meshBasicMaterial color="#f8fafc" wireframe transparent opacity={0.8} />
      </mesh>
    </group>
  );
}

/** Fileu (tenis / volei): doi stâlpi, plasă și banda albă de sus */
export function CourtNet({ width, height, postOut = 0.9 }: { width: number; height: number; postOut?: number }) {
  const hw = width / 2 + postOut;
  return (
    <group>
      <Post from={[0, 0, -hw]} to={[0, height + 0.05, -hw]} r={0.05} color="#1f2937" />
      <Post from={[0, 0, hw]} to={[0, height + 0.05, hw]} r={0.05} color="#1f2937" />
      <NetPanel w={hw * 2} h={height * (height > 2 ? 0.4 : 0.9)} seg={0.1} position={[0, height * (height > 2 ? 0.8 : 0.47), 0]} rotation={[0, Math.PI / 2, 0]} color="#111827" />
      <mesh position={[0, height, 0]}>
        <boxGeometry args={[0.02, 0.07, hw * 2]} />
        <meshStandardMaterial color={WHITE} />
      </mesh>
    </group>
  );
}

/** Gard perimetral cu stâlpi și plasă de sârmă */
export function Fence({ size, height = 3 }: { size: [number, number]; height?: number }) {
  const [L, W] = size;
  const sides: { pos: THREE.Vector3Tuple; rot: number; len: number }[] = [
    { pos: [0, height / 2, -W / 2], rot: 0, len: L },
    { pos: [0, height / 2, W / 2], rot: 0, len: L },
    { pos: [-L / 2, height / 2, 0], rot: Math.PI / 2, len: W },
    { pos: [L / 2, height / 2, 0], rot: Math.PI / 2, len: W },
  ];
  const posts = useMemo(() => {
    const out: [number, number][] = [];
    for (let x = -L / 2; x <= L / 2 + 0.01; x += 3) out.push([x, -W / 2], [x, W / 2]);
    for (let z = -W / 2 + 3; z < W / 2; z += 3) out.push([-L / 2, z], [L / 2, z]);
    return out;
  }, [L, W]);
  return (
    <group>
      {sides.map((s, i) => (
        <NetPanel key={i} w={s.len} h={height} seg={0.6} position={s.pos} rotation={[0, s.rot, 0]} color="#94a3b8" opacity={0.28} />
      ))}
      {posts.map(([x, z]) => (
        <mesh key={`${x}:${z}`} position={[x, height / 2, z]}>
          <cylinderGeometry args={[0.035, 0.035, height, 6]} />
          <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/* ── Sala de fitness ── */

export function Treadmill({ position, rotation = 0 }: { position: [number, number]; rotation?: number }) {
  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.9, 0.25, 0.85]} />
        <meshStandardMaterial color="#1f2937" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.28, 0]}>
        <boxGeometry args={[1.6, 0.02, 0.6]} />
        <meshStandardMaterial color="#0b0f17" roughness={0.9} />
      </mesh>
      <Post from={[0.8, 0.25, -0.38]} to={[0.85, 1.3, -0.38]} r={0.035} color={STEEL} />
      <Post from={[0.8, 0.25, 0.38]} to={[0.85, 1.3, 0.38]} r={0.035} color={STEEL} />
      <mesh position={[0.9, 1.35, 0]} rotation={[0, 0, -0.5]} castShadow>
        <boxGeometry args={[0.1, 0.4, 0.8]} />
        <meshStandardMaterial color="#111827" emissive="#0f52ba" emissiveIntensity={0.25} />
      </mesh>
    </group>
  );
}

export function WeightBench({ position, rotation = 0 }: { position: [number, number]; rotation?: number }) {
  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[1.3, 0.12, 0.32]} />
        <meshStandardMaterial color="#111827" roughness={0.7} />
      </mesh>
      <Post from={[-0.5, 0, 0]} to={[-0.5, 0.42, 0]} r={0.04} color={STEEL} />
      <Post from={[0.5, 0, 0]} to={[0.5, 0.42, 0]} r={0.04} color={STEEL} />
    </group>
  );
}

export function SquatRack({ position, rotation = 0 }: { position: [number, number]; rotation?: number }) {
  const corners: [number, number][] = [
    [-0.6, -0.6],
    [0.6, -0.6],
    [-0.6, 0.6],
    [0.6, 0.6],
  ];
  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, rotation, 0]}>
      {corners.map(([x, z]) => (
        <Post key={`${x}${z}`} from={[x, 0, z]} to={[x, 2.3, z]} r={0.04} color="#0f172a" />
      ))}
      <Post from={[-0.6, 2.3, -0.6]} to={[-0.6, 2.3, 0.6]} r={0.04} color="#0f172a" />
      <Post from={[0.6, 2.3, -0.6]} to={[0.6, 2.3, 0.6]} r={0.04} color="#0f172a" />
      <Post from={[-1.05, 1.4, 0.6]} to={[1.05, 1.4, 0.6]} r={0.025} color="#d1d5db" />
      {[-0.95, 0.95].map((x) => (
        <mesh key={x} position={[x, 1.4, 0.6]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.06, 24]} />
          <meshStandardMaterial color="#111827" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

export function DumbbellRack({ position, rotation = 0, count = 8 }: { position: [number, number]; rotation?: number; count?: number }) {
  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[count * 0.32, 0.06, 0.5]} />
        <meshStandardMaterial color="#374151" metalness={0.5} roughness={0.4} />
      </mesh>
      {Array.from({ length: count }, (_, i) => {
        const x = (i - (count - 1) / 2) * 0.32;
        const r = 0.06 + i * 0.006;
        return (
          <group key={i} position={[x, 0.47 + r * 0.4, 0]}>
            {[-0.12, 0.12].map((z) => (
              <mesh key={z} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[r, r, 0.07, 12]} />
                <meshStandardMaterial color="#111827" roughness={0.5} />
              </mesh>
            ))}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.3, 6]} />
              <meshStandardMaterial color="#d1d5db" metalness={0.8} roughness={0.2} />
            </mesh>
          </group>
        );
      })}
      <Post from={[-(count * 0.16), 0, 0]} to={[-(count * 0.16), 0.4, 0]} r={0.04} color={STEEL} />
      <Post from={[count * 0.16, 0, 0]} to={[count * 0.16, 0.4, 0]} r={0.04} color={STEEL} />
    </group>
  );
}

export function CableMachine({ position, rotation = 0 }: { position: [number, number]; rotation?: number }) {
  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, rotation, 0]}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <boxGeometry args={[0.9, 2.2, 0.5]} />
        <meshStandardMaterial color="#1f2937" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.6, 0.27]}>
        <boxGeometry args={[0.5, 0.9, 0.05]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.5, 0.75]} castShadow>
        <boxGeometry args={[0.5, 0.1, 0.6]} />
        <meshStandardMaterial color="#0f52ba" roughness={0.6} />
      </mesh>
    </group>
  );
}

/** Pereții sălii: doar doi pereți (în spate), ca să nu ascundă interiorul */
export function RoomWalls({ size, height = 4 }: { size: [number, number]; height?: number }) {
  const [L, W] = size;
  return (
    <group>
      <mesh position={[0, height / 2, -W / 2]} receiveShadow>
        <boxGeometry args={[L, height, 0.2]} />
        <meshStandardMaterial color="#e5e7eb" roughness={0.9} />
      </mesh>
      <mesh position={[-L / 2, height / 2, 0]} receiveShadow>
        <boxGeometry args={[0.2, height, W]} />
        <meshStandardMaterial color="#eef2f7" roughness={0.9} />
      </mesh>
      {/* oglinda de pe peretele din spate */}
      <mesh position={[L * 0.15, 1.5, -W / 2 + 0.11]}>
        <planeGeometry args={[L * 0.5, 2]} />
        <meshStandardMaterial color="#cbd5e1" metalness={1} roughness={0.08} />
      </mesh>
    </group>
  );
}
