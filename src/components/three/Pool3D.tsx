import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ExplodedLayer } from "./ExplodedLayer";
import { HotspotPin } from "./HotspotPin";
import { Slab, ZoneSurface, type ZoneRect } from "./parts";
import { concreteTexture, labelTexture, poolTileTexture, useTextureSet } from "./ProceduralTextures";
import type { SceneProps } from "./showcaseStore";
import { getVenueDims } from "./venues";

const DEPTH = 1.6; // adâncimea cuvei (exagerată ușor, ca straturile să se vadă)
const WATER_Y = -0.15;
const LANE_W = 2.5;

/**
 * Bazin în 3 straturi: cuvă din faianță cu iluminat → apă cu marcaje de adâncime →
 * blocuri de start și corzi. Culoarul 1 e în spate (sus pe ecran), ca în planul 2D.
 */
export default function Pool3D({ zones, selectedZone, onSelectZone, availability, description }: SceneProps) {
  const lanes = zones.length;
  const dims = getVenueDims("pool", lanes);
  const [L, W] = dims.court;
  const [PL, PW] = dims.plate;
  const gap = dims.gap;

  const laneRects = useMemo<ZoneRect[]>(
    () => zones.map((z, i) => ({ id: z.id, rect: [-L / 2, -W / 2 + i * LANE_W, L / 2, -W / 2 + (i + 1) * LANE_W] })),
    [zones, L, W]
  );

  const covered = !description || /acoperit/i.test(description);
  const selectedIndex = zones.findIndex((z) => z.id === selectedZone);

  return (
    <group>
      {/* 0 · Cuva: fund din faianță cu caustice, pereți, iluminat subacvatic, plaja de beton */}
      <ExplodedLayer index={0} gap={gap}>
        <Basin L={L} W={W} PL={PL} PW={PW} lanes={lanes} />
        <HotspotPin
          position={[L / 2 - 2, -DEPTH + 0.2, W / 2 - 1]}
          title="Cuva bazinului"
          align="left"
          items={[
            { label: "Placare", value: "Faianță ceramică" },
            { label: "Iluminat", value: "LED subacvatic" },
            { label: "Recirculare", value: "Guri de fund + preaplin" },
          ]}
        />
      </ExplodedLayer>

      {/* 1 · Apa: suprafață animată + volum + marcaje de adâncime */}
      <ExplodedLayer index={1} gap={gap}>
        <WaterVolume L={L} W={W} />
        <WaterSurface L={L} W={W} />
        <DepthMarkers L={L} W={W} />
        <HotspotPin
          position={[0, WATER_Y + 0.3, -W / 2 + 0.6]}
          title="Apă"
          items={[
            { label: "Lungime", value: `${L} m` },
            { label: "Adâncime", value: "1,2 – 2,0 m" },
            { label: "Temperatură", value: covered ? "27 °C, acoperit" : "26 °C" },
          ]}
        />
      </ExplodedLayer>

      {/* 2 · Blocuri de start, corzi, steagurile de spate + culoarele selectabile */}
      <ExplodedLayer index={2} gap={gap}>
        <LaneRopes L={L} W={W} lanes={lanes} />
        {zones.map((z, i) => (
          <StartingBlock key={z.id} x={-L / 2 - 0.45} z={-W / 2 + (i + 0.5) * LANE_W} n={i + 1} active={i === selectedIndex} />
        ))}
        <BackstrokeFlags x={-L / 2 + 5} W={W} />
        <BackstrokeFlags x={L / 2 - 5} W={W} />
        <ZoneSurface size={[L, W]} zones={laneRects} selected={selectedZone} onSelect={onSelectZone} y={WATER_Y + 0.06} pick={(x, z) => {
          if (Math.abs(x) > L / 2) return null;
          const i = Math.floor((z + W / 2) / LANE_W);
          return zones[i]?.id ?? null;
        }} />
        <HotspotPin
          position={[-L / 2 - 0.45, 0.9, -W / 2 + 0.5 * LANE_W]}
          title="Culoare"
          align="right"
          items={[
            { label: "Culoare", value: `${lanes} × ${LANE_W} m` },
            { label: "Ales", value: selectedIndex >= 0 ? `Culoarul ${selectedIndex + 1}` : "—" },
            { label: "Disponibilitate", value: availability ?? "—" },
          ]}
        />
      </ExplodedLayer>
    </group>
  );
}

/* ─────────────────────────── Cuva ─────────────────────────── */

function Basin({ L, W, PL, PW, lanes }: { L: number; W: number; PL: number; PW: number; lanes: number }) {
  const tiles = useTextureSet(() => poolTileTexture(lanes), [lanes]);
  const concrete = useTextureSet(concreteTexture, []);
  const wallTex = useTextureSet(() => {
    const t = tiles.map.clone();
    t.repeat.set(4, 0.25);
    t.needsUpdate = true;
    return { map: t };
  }, [tiles]);

  useFrame(({ clock }) => {
    const e = tiles.emissiveMap;
    if (e) {
      e.offset.x = clock.elapsedTime * 0.012;
      e.offset.y = Math.sin(clock.elapsedTime * 0.3) * 0.02;
    }
  });

  const deckW = (PW - W) / 2;
  const deckL = (PL - L) / 2;
  const wallT = 0.25;

  return (
    <group>
      {/* fundul */}
      <mesh position={[0, -DEPTH, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[L, W]} />
        <meshStandardMaterial
          map={tiles.map}
          roughnessMap={tiles.roughnessMap}
          roughness={0.35}
          emissiveMap={tiles.emissiveMap}
          emissive="#a5f3fc"
          emissiveIntensity={0.45}
        />
      </mesh>
      {/* pereții cuvei (faianță) */}
      {[
        { p: [0, -DEPTH / 2, -W / 2 - wallT / 2], s: [L + wallT * 2, DEPTH, wallT] },
        { p: [0, -DEPTH / 2, W / 2 + wallT / 2], s: [L + wallT * 2, DEPTH, wallT] },
        { p: [-L / 2 - wallT / 2, -DEPTH / 2, 0], s: [wallT, DEPTH, W] },
        { p: [L / 2 + wallT / 2, -DEPTH / 2, 0], s: [wallT, DEPTH, W] },
      ].map(({ p, s }, i) => (
        <mesh key={i} position={p as THREE.Vector3Tuple} castShadow receiveShadow>
          <boxGeometry args={s as THREE.Vector3Tuple} />
          <meshStandardMaterial map={wallTex.map} color="#bfe9f7" roughness={0.3} />
        </mesh>
      ))}
      {/* benzi LED pe pereții lungi */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, -DEPTH * 0.55, side * (W / 2 - 0.01)]} rotation={[0, side === 1 ? Math.PI : 0, 0]}>
          <planeGeometry args={[L * 0.92, 0.08]} />
          <meshStandardMaterial color="#e0f2fe" emissive="#7dd3fc" emissiveIntensity={2.5} toneMapped={false} />
        </mesh>
      ))}
      {/* gurile de fund */}
      {[-L / 4, 0, L / 4].map((x) => (
        <mesh key={x} position={[x, -DEPTH + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.6, 0.6, 6, 6]} />
          <meshStandardMaterial color="#334155" wireframe />
        </mesh>
      ))}
      {/* plaja (deck): patru plăci în jurul cuvei, cu jgheab de preaplin */}
      <group>
        <Deck pos={[0, -W / 2 - wallT - (deckW - wallT) / 2]} size={[PL, deckW - wallT]} set={concrete} />
        <Deck pos={[0, W / 2 + wallT + (deckW - wallT) / 2]} size={[PL, deckW - wallT]} set={concrete} />
        <Deck pos={[-L / 2 - wallT - (deckL - wallT) / 2, 0]} size={[deckL - wallT, W + wallT * 2]} set={concrete} />
        <Deck pos={[L / 2 + wallT + (deckL - wallT) / 2, 0]} size={[deckL - wallT, W + wallT * 2]} set={concrete} />
      </group>
    </group>
  );
}

function Deck({ pos, size, set }: { pos: [number, number]; size: [number, number]; set: ReturnType<typeof concreteTexture> }) {
  return (
    <group position={[pos[0], 0, pos[1]]}>
      <Slab size={size} top={0} thickness={DEPTH + 0.3} set={set} color="#e7e2da" roughness={0.85} />
    </group>
  );
}

/* ─────────────────────────── Apa ─────────────────────────── */

const waterVertex = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  float h(vec2 p) {
    return sin(p.x * 0.9 + uTime * 1.2) * 0.035
         + sin(p.y * 1.3 + uTime * 0.9) * 0.025
         + sin((p.x + p.y) * 2.3 + uTime * 1.7) * 0.012;
  }
  void main() {
    vec3 pos = position;
    vec2 p = pos.xz;
    pos.y += h(p);
    float e = 0.05;
    vec3 n = normalize(vec3(
      -(h(p + vec2(e, 0.0)) - h(p - vec2(e, 0.0))) / (2.0 * e),
      1.0,
      -(h(p + vec2(0.0, e)) - h(p - vec2(0.0, e))) / (2.0 * e)));
    vNormal = normalize(mat3(modelMatrix) * n);
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const waterFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uLightDir;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  float caustic(vec2 p) {
    vec2 q = p * 0.55;
    float c = 0.0;
    for (int i = 0; i < 3; i++) {
      q += vec2(sin(q.y * 1.7 + uTime * 0.6), cos(q.x * 1.3 - uTime * 0.5));
      c += 1.0 / (1.0 + 6.0 * abs(sin(q.x + q.y)));
    }
    return c / 3.0;
  }
  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vNormal);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec3 col = mix(uShallow, uDeep, 0.3 + 0.5 * fres);
    vec3 H = normalize(normalize(uLightDir) + V);
    float spec = pow(max(dot(N, H), 0.0), 140.0) * 1.4;
    float c = caustic(vWorldPos.xz);
    col += vec3(0.55, 0.9, 1.0) * smoothstep(0.4, 0.95, c) * 0.16;
    col += spec + fres * 0.3 * vec3(0.85, 0.93, 1.0);
    gl_FragColor = vec4(col, 0.62 + fres * 0.3);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Suprafața apei: valuri în vertex shader, fresnel + reflexie speculară + licăr de caustice */
function WaterSurface({ L, W }: { L: number; W: number }) {
  const geom = useMemo(() => {
    const g = new THREE.PlaneGeometry(L, W, 120, Math.max(24, Math.round(W * 5)));
    g.rotateX(-Math.PI / 2);
    return g;
  }, [L, W]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: waterVertex,
        fragmentShader: waterFragment,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uDeep: { value: new THREE.Color("#0b5a8c") },
          uShallow: { value: new THREE.Color("#3cc4e6") },
          uLightDir: { value: new THREE.Vector3(0.4, 1, 0.3) },
        },
      }),
    []
  );
  useLayoutEffect(
    () => () => {
      geom.dispose();
      mat.dispose();
    },
    [geom, mat]
  );
  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime;
  });
  return <mesh geometry={geom} material={mat} position={[0, WATER_Y, 0]} renderOrder={4} />;
}

/** Volumul apei: vizibil mai ales când stratul e ridicat deasupra cuvei */
function WaterVolume({ L, W }: { L: number; W: number }) {
  const h = DEPTH + WATER_Y;
  return (
    <mesh position={[0, WATER_Y - h / 2, 0]} renderOrder={3}>
      <boxGeometry args={[L, h, W]} />
      <meshStandardMaterial color="#1593c9" transparent opacity={0.22} roughness={0.1} depthWrite={false} />
    </mesh>
  );
}

function DepthMarkers({ L, W }: { L: number; W: number }) {
  const labels = useTextureSet(
    () => ({
      shallow: labelTexture("1,2 m", { bg: "#ffffff", fg: "#0b1b36" }),
      deep: labelTexture("2,0 m", { bg: "#ffffff", fg: "#0b1b36" }),
    }),
    []
  );
  const marks: { x: number; tex: THREE.Texture }[] = [
    { x: -L / 2 + 1.5, tex: labels.shallow },
    { x: L / 2 - 1.5, tex: labels.deep },
    { x: 0, tex: labels.deep },
  ];
  return (
    <group>
      {marks.flatMap(({ x, tex }) =>
        [-1, 1].map((side) => (
          <mesh key={`${x}${side}`} position={[x, WATER_Y + 0.02, side * (W / 2 - 0.35)]} rotation={[-Math.PI / 2, 0, side === 1 ? 0 : Math.PI]}>
            <planeGeometry args={[1.1, 0.55]} />
            <meshStandardMaterial map={tex} roughness={0.4} />
          </mesh>
        ))
      )}
    </group>
  );
}

/* ─────────────────────────── Corzi și blocuri ─────────────────────────── */

/** Corzile dintre culoare: flotoare (InstancedMesh), roșii la capete, albastru / alb la mijloc */
function LaneRopes({ L, W, lanes }: { L: number; W: number; lanes: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const spacing = 0.32;
  const perRope = Math.floor(L / spacing);
  const ropes = lanes + 1;
  const count = perRope * ropes;
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    let k = 0;
    for (let r = 0; r < ropes; r++) {
      const z = -W / 2 + r * LANE_W + (r === 0 ? 0.15 : r === lanes ? -0.15 : 0);
      for (let i = 0; i < perRope; i++) {
        const x = -L / 2 + spacing / 2 + i * spacing;
        m.makeTranslation(x, WATER_Y + 0.04, z);
        mesh.setMatrixAt(k, m);
        const fromEnd = Math.min(x + L / 2, L / 2 - x);
        mesh.setColorAt(k, c.set(fromEnd < 5 ? "#dc2626" : i % 3 === 0 ? "#f8fafc" : r % 2 ? "#1d4ed8" : "#16a34a"));
        k++;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [L, W, lanes, perRope, ropes]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} castShadow>
      <sphereGeometry args={[0.09, 10, 8]} />
      <meshStandardMaterial roughness={0.35} />
    </instancedMesh>
  );
}

function StartingBlock({ x, z, n, active }: { x: number; z: number; n: number; active: boolean }) {
  const label = useTextureSet(() => ({ map: labelTexture(String(n)) }), [n]);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((_, dt) => {
    if (mat.current) mat.current.emissiveIntensity = THREE.MathUtils.damp(mat.current.emissiveIntensity, active ? 0.8 : 0, 8, dt);
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.3, 0]} castShadow>
        <boxGeometry args={[0.5, 0.6, 0.5]} />
        <meshStandardMaterial color="#e5e7eb" roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[0.02, 0.66, 0]} rotation={[0, 0, -0.18]} castShadow>
        <boxGeometry args={[0.62, 0.08, 0.52]} />
        <meshStandardMaterial ref={mat} color="#0f52ba" emissive="#38bdf8" emissiveIntensity={0} roughness={0.6} />
      </mesh>
      <mesh position={[-0.26, 0.3, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.42, 0.21]} />
        <meshStandardMaterial map={label.map} />
      </mesh>
    </group>
  );
}

/** Firul cu stegulețe de la 5 m (pentru spate) */
function BackstrokeFlags({ x, W }: { x: number; W: number }) {
  const flags = Math.round(W / 0.6);
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[x, 0.9, s * (W / 2 + 0.6)]}>
          <cylinderGeometry args={[0.03, 0.03, 1.8, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[x, 1.75, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.008, 0.008, W + 1.2, 4]} />
        <meshBasicMaterial color="#334155" />
      </mesh>
      {Array.from({ length: flags }, (_, i) => (
        <mesh key={i} position={[x, 1.6, -W / 2 + (i + 0.5) * (W / flags)]} rotation={[0, Math.PI / 2, Math.PI]}>
          <circleGeometry args={[0.18, 3]} />
          <meshStandardMaterial color={i % 2 ? "#dc2626" : "#1d4ed8"} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
