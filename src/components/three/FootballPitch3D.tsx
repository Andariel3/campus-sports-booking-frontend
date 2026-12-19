import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ExplodedLayer, ShowWhenExploded } from "./ExplodedLayer";
import { HotspotPin } from "./HotspotPin";
import { CornerFlag, CushionLayer, Dugout, Floodlight, FoundationLayer, Goal, MarkingsPlane, Slab, ZoneSurface, type ZoneRect } from "./parts";
import { markingsTexture, sweepTexture, turfTexture, useTextureSet } from "./ProceduralTextures";
import { useShowcase, type SceneProps } from "./showcaseStore";
import { getVenueDims, playersFromDescription } from "./venues";

const DIMS = getVenueDims("football");
const [L, W] = DIMS.court;
const [PL, PW] = DIMS.plate;
const OX = (PL - L) / 2;
const OY = (PW - W) / 2;

/** Teren de fotbal în 4 straturi: drenaj → gazon → marcaje și zone → echipamente */
export default function FootballPitch3D({ zones, selectedZone, onSelectZone, availability, description }: SceneProps) {
  const gap = DIMS.gap;
  const turf = useTextureSet(() => turfTexture(12), []);
  const lines = useTextureSet(
    () => ({
      map: markingsTexture(PL, PW, ({ line, rect, arc, dot }) => {
        rect(OX, OY, L, W);
        line(OX + L / 2, OY, OX + L / 2, OY + W);
        arc(OX + L / 2, OY + W / 2, 3);
        dot(OX + L / 2, OY + W / 2, 0.15);
        for (const side of [0, 1]) {
          const gx = side ? OX + L : OX;
          const d = side ? -1 : 1;
          rect(side ? gx - 6 : gx, OY + W / 2 - 6, 6, 12); // suprafața de pedeapsă
          rect(side ? gx - 2 : gx, OY + W / 2 - 3, 2, 6); // suprafața porții
          dot(gx + d * 6, OY + W / 2, 0.12); // punctul de la 6 m
          arc(gx + d * 6, OY + W / 2, 2.5, side ? Math.PI * 0.62 : -Math.PI * 0.38, side ? Math.PI * 1.38 : Math.PI * 0.38);
          arc(gx, OY, 0.5, side ? Math.PI / 2 : 0, side ? Math.PI : Math.PI / 2);
          arc(gx, OY + W, 0.5, side ? Math.PI : -Math.PI / 2, side ? Math.PI * 1.5 : 0);
        }
      }),
    }),
    []
  );

  const zoneRects = useMemo<ZoneRect[]>(
    () =>
      zones.map((z) => ({
        id: z.id,
        rect: z.id === "half-a" ? [-L / 2, -W / 2, 0, W / 2] : z.id === "half-b" ? [0, -W / 2, L / 2, W / 2] : [-L / 2, -W / 2, L / 2, W / 2],
      })),
    [zones]
  );

  const players = playersFromDescription(description) ?? "10";
  const lit = !description || /nocturn/i.test(description);

  return (
    <group>
      {/* 0 · Drenaj și fundație */}
      <ExplodedLayer index={0} gap={gap}>
        <FoundationLayer size={[PL, PW]} top={-0.32} pipes={6} />
        <HotspotPin
          position={[-PL / 2 + 4, -0.2, PW / 2 - 2]}
          title="Drenaj și fundație"
          align="right"
          items={[
            { label: "Țevi de drenaj", value: "6 × Ø 110 mm" },
            { label: "Strat drenant", value: "Pietriș 0/32" },
            { label: "Bază", value: "Beton compactat" },
          ]}
        />
      </ExplodedLayer>

      {/* 1 · Strat elastic + gazon, cu secțiunea prin fire și „sweep”-ul de lumină */}
      <ExplodedLayer index={1} gap={gap}>
        <CushionLayer size={[PL, PW]} top={-0.12} thickness={0.2} />
        <Slab size={[PL, PW]} top={0} thickness={0.12} set={turf} roughness={0.95} bumpScale={2.5} />
        <group position={[PL / 2 - 3.5, 0, PW / 2 - 3.5]}>
          <ShowWhenExploded from={0.5}>
            <TurfFibers />
          </ShowWhenExploded>
        </group>
        <LightSweep size={[L, W]} />
        <HotspotPin
          position={[PL / 2 - 3.5, 0.5, PW / 2 - 3.5]}
          title="Gazon"
          align="left"
          items={[
            { label: "Suprafață", value: "Gazon sintetic" },
            { label: "Fir", value: "40 mm, monofilament" },
            { label: "Strat elastic", value: "Shock-pad 10 mm" },
          ]}
        />
      </ExplodedLayer>

      {/* 2 · Marcaje + zonele de rezervare */}
      <ExplodedLayer index={2} gap={gap}>
        <MarkingsPlane size={[PL, PW]} texture={lines.map} />
        <ZoneSurface
          size={[L, W]}
          zones={zoneRects}
          selected={selectedZone}
          onSelect={onSelectZone}
          pick={(x, z) => {
            if (Math.abs(z) > W / 2 || Math.abs(x) > L / 2) return null;
            if (zones.length === 1 || Math.abs(x) < 3) return zones[0].id; // cercul central = teren întreg
            return x < 0 ? "half-a" : "half-b";
          }}
        />
        <HotspotPin
          position={[0, 0.3, -W / 2 + 1]}
          title="Teren"
          items={[
            { label: "Dimensiuni", value: `${L} × ${W} m` },
            { label: "Capacitate", value: `${players} jucători` },
            { label: "Disponibilitate", value: availability ?? "—" },
          ]}
        />
      </ExplodedLayer>

      {/* 3 · Echipamente */}
      <ExplodedLayer index={3} gap={gap}>
        <Goal x={-L / 2} dir={-1} width={5} height={2} depth={1.2} />
        <Goal x={L / 2} dir={1} width={5} height={2} depth={1.2} />
        {[
          [-L / 2, -W / 2],
          [L / 2, -W / 2],
          [-L / 2, W / 2],
          [L / 2, W / 2],
        ].map(([x, z]) => (
          <CornerFlag key={`${x}${z}`} x={x} z={z} />
        ))}
        {lit &&
          [
            [-PL / 2 + 0.8, -PW / 2 + 0.8],
            [PL / 2 - 0.8, -PW / 2 + 0.8],
            [-PL / 2 + 0.8, PW / 2 - 0.8],
            [PL / 2 - 0.8, PW / 2 - 0.8],
          ].map(([x, z]) => <Floodlight key={`${x}${z}`} position={[x, z]} aim={[x * 0.35, z * 0.2]} height={12} />)}
        <Dugout position={[-5, -PW / 2 + 1.4]} />
        <Dugout position={[5, -PW / 2 + 1.4]} />
        {lit && (
          <HotspotPin
            position={[PL / 2 - 0.8, 12.8, -PW / 2 + 0.8]}
            title="Iluminat nocturn"
            align="left"
            items={[
              { label: "Stâlpi", value: "4 × 12 m, LED" },
              { label: "Iluminare medie", value: "300 lux" },
              { label: "Program", value: "până la închidere" },
            ]}
          />
        )}
      </ExplodedLayer>
    </group>
  );
}

/** Secțiune prin gazon: fire individuale (InstancedMesh), vizibile doar în vederea explodată */
function TurfFibers({ count = 1400, size = 3, height = 0.35 }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      p.set((r() - 0.5) * size, height / 2, (r() - 0.5) * size);
      e.set((r() - 0.5) * 0.35, r() * Math.PI, (r() - 0.5) * 0.35);
      q.setFromEuler(e);
      s.set(1, 0.7 + r() * 0.6, 1);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.setHSL(0.31 + r() * 0.04, 0.55, 0.3 + r() * 0.15));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [count, size, height]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} castShadow>
      <coneGeometry args={[0.018, height, 3]} />
      <meshStandardMaterial roughness={0.8} />
    </instancedMesh>
  );
}

/** Bandă de lumină care traversează lent terenul */
function LightSweep({ size }: { size: [number, number] }) {
  const { reduce } = useShowcase();
  const tex = useTextureSet(() => {
    const t = sweepTexture();
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(3, 1);
    return { map: t };
  }, []);
  useFrame(({ clock }) => {
    const rep = 3;
    const u = ((clock.elapsedTime * 0.06) % 1.8) - 0.4; // poziția benzii pe lungime, cu pauză
    tex.map.offset.x = 0.5 - u * rep;
  });
  if (reduce) return null;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} renderOrder={1}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex.map} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} />
    </mesh>
  );
}
