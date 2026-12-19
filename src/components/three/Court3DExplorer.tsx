import { useMemo } from "react";
import { ExplodedLayer } from "./ExplodedLayer";
import { HotspotPin, type HotspotItem } from "./HotspotPin";
import {
  BasketHoop,
  CableMachine,
  CourtNet,
  CushionLayer,
  DumbbellRack,
  Dugout,
  Fence,
  FoundationLayer,
  Goal,
  MarkingsPlane,
  RoomWalls,
  Slab,
  SquatRack,
  Treadmill,
  WeightBench,
  ZoneSurface,
  type ZoneRect,
} from "./parts";
import { markingsTexture, surfaceTexture, useTextureSet } from "./ProceduralTextures";
import type { SceneProps } from "./showcaseStore";
import { getSurface, getVenueDims, playersFromDescription, SURFACE_LABEL, type VenueKind } from "./venues";

type CourtKind = Exclude<VenueKind, "pool" | "football">;

interface Court3DExplorerProps extends SceneProps {
  kind: CourtKind;
}

/**
 * Terenurile și sala de fitness, cu aceeași stivă explodată:
 * fundație → suprafața de joc → linii și zone → echipamente.
 */
export default function Court3DExplorer({ kind, zones, selectedZone, onSelectZone, availability, description }: Court3DExplorerProps) {
  const dims = getVenueDims(kind);
  const [L, W] = dims.court;
  const [PL, PW] = dims.plate;
  const gap = dims.gap;
  const surface = getSurface(kind, description);

  const surfaceSet = useTextureSet(() => surfaceTexture(surface, kind), [surface, kind]);
  const lines = useTextureSet(() => ({ map: courtMarkings(kind, PL, PW, L, W) }), [kind, PL, PW, L, W]);

  const zoneRects = useMemo<ZoneRect[]>(() => zoneRectsFor(kind, zones.map((z) => z.id), L, W), [kind, zones, L, W]);
  const pick = (x: number, z: number) => pickZone(kind, zoneRects, x, z, L, W);

  const players = playersFromDescription(description);
  const isGym = kind === "fitness";
  // pe zgură / nisip nu există pernă elastică: stratul de sub e piatră spartă
  const looseSurface = surface === "clay" || surface === "sand";

  const courtItems: HotspotItem[] = [
    { label: "Dimensiuni", value: `${fmt(L)} × ${fmt(W)} m` },
    ...(players ? [{ label: "Capacitate", value: `${players} jucători` }] : []),
    { label: "Disponibilitate", value: availability ?? "—" },
  ];

  return (
    <group>
      {/* 0 · Fundație */}
      <ExplodedLayer index={0} gap={gap}>
        <FoundationLayer size={[PL, PW]} top={-0.3} pipes={looseSurface ? 4 : 0} />
        <HotspotPin
          position={[-PL / 2 + 2.5, -0.4, PW / 2 - 1.5]}
          title={isGym ? "Șapă" : "Fundație"}
          items={[
            { label: "Bază", value: looseSurface ? "Piatră spartă + drenaj" : "Șapă de beton" },
            { label: "Grosime", value: looseSurface ? "25 cm" : "15 cm" },
          ]}
        />
      </ExplodedLayer>

      {/* 1 · Perna elastică + suprafața de joc */}
      <ExplodedLayer index={1} gap={gap}>
        {!looseSurface && <CushionLayer size={[PL, PW]} top={-0.1} thickness={0.2} />}
        <Slab
          size={[PL, PW]}
          top={0}
          thickness={looseSurface ? 0.3 : 0.1}
          set={surfaceSet}
          roughness={surface === "hardwood" ? 0.45 : 0.9}
          bumpScale={surface === "hardwood" ? 0.6 : 2}
        />
        <HotspotPin
          position={[PL / 2 - 2, 0.3, PW / 2 - 1.5]}
          title="Suprafața de joc"
          align="left"
          items={[
            { label: "Material", value: SURFACE_LABEL[surface] },
            { label: "Strat de sub", value: looseSurface ? "Fără, direct pe drenaj" : isGym ? "Placă de 30 mm" : "Pernă elastică" },
          ]}
        />
      </ExplodedLayer>

      {/* 2 · Linii și zone de rezervare */}
      <ExplodedLayer index={2} gap={gap}>
        <MarkingsPlane size={[PL, PW]} texture={lines.map} />
        <ZoneSurface size={isGym ? [PL, PW] : [L, W]} zones={zoneRects} selected={selectedZone} onSelect={onSelectZone} pick={pick} />
        <HotspotPin position={[0, 0.3, -W / 2 + (isGym ? 1.5 : 0.8)]} title={isGym ? "Sală" : "Teren"} items={courtItems} />
      </ExplodedLayer>

      {/* 3 · Echipamente */}
      <ExplodedLayer index={3} gap={gap}>
        <Equipment kind={kind} L={L} W={W} PL={PL} PW={PW} />
      </ExplodedLayer>
    </group>
  );
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","));

function Equipment({ kind, L, W, PL, PW }: { kind: CourtKind; L: number; W: number; PL: number; PW: number }) {
  switch (kind) {
    case "basketball":
      return (
        <group>
          <BasketHoop x={-L / 2} dir={-1} />
          <BasketHoop x={L / 2} dir={1} />
          <Dugout position={[-4, -PW / 2 + 1]} length={4} />
          <Dugout position={[4, -PW / 2 + 1]} length={4} />
        </group>
      );
    case "tennis":
      return (
        <group>
          <CourtNet width={W} height={1.07} />
          <Fence size={[PL - 0.4, PW - 0.4]} height={3} />
          <mesh position={[0, 1.1, -W / 2 - 2.2]} castShadow>
            <boxGeometry args={[0.6, 2.2, 0.6]} />
            <meshStandardMaterial color="#166534" roughness={0.6} />
          </mesh>
        </group>
      );
    case "volleyball":
      return (
        <group>
          <CourtNet width={W} height={2.43} postOut={1} />
          <Dugout position={[-4, -PW / 2 + 1.2]} length={3.5} />
          <Dugout position={[4, -PW / 2 + 1.2]} length={3.5} />
        </group>
      );
    case "handball":
      return (
        <group>
          <Goal x={-L / 2} dir={-1} width={3} height={2} depth={1} />
          <Goal x={L / 2} dir={1} width={3} height={2} depth={1} />
          <Dugout position={[-5, -PW / 2 + 0.9]} length={4} />
          <Dugout position={[5, -PW / 2 + 0.9]} length={4} />
        </group>
      );
    case "fitness":
      return (
        <group>
          <RoomWalls size={[PL, PW]} />
          {[-1.5, 0.5, 2.5, 4.5].map((z) => (
            <Treadmill key={z} position={[-L / 2 + 2.5, z - 1]} rotation={Math.PI} />
          ))}
          {[-3.6, -1.2].map((x) => (
            <WeightBench key={x} position={[x, 1.5]} rotation={Math.PI / 2} />
          ))}
          <DumbbellRack position={[-2.4, -W / 2 + 1]} count={10} />
          <SquatRack position={[-2.4, 4.5]} />
          {[2.5, 5.5, 8.5].map((x) => (
            <CableMachine key={x} position={[x, -W / 2 + 1.2]} />
          ))}
          <CableMachine position={[5.5, 3.5]} rotation={Math.PI} />
          <CableMachine position={[8.5, 3.5]} rotation={Math.PI} />
        </group>
      );
  }
}

/* ─────────────────────────── Zone ─────────────────────────── */

/** Zonele sălii de fitness, pe lungime: cardio | greutăți libere | aparate */
const GYM_SPLIT = [-5, 1];

function zoneRectsFor(kind: CourtKind, ids: string[], L: number, W: number): ZoneRect[] {
  if (kind === "fitness") {
    const [a, b] = GYM_SPLIT;
    const rects: Record<string, ZoneRect["rect"]> = {
      cardio: [-L / 2, -W / 2, a, W / 2],
      weights: [a, -W / 2, b, W / 2],
      machines: [b, -W / 2, L / 2, W / 2],
    };
    return ids.filter((id) => rects[id]).map((id) => ({ id, rect: rects[id] }));
  }
  return ids.map((id) => ({
    id,
    rect: id === "half-a" ? [-L / 2, -W / 2, 0, W / 2] : id === "half-b" ? [0, -W / 2, L / 2, W / 2] : [-L / 2, -W / 2, L / 2, W / 2],
  }));
}

function pickZone(kind: CourtKind, rects: ZoneRect[], x: number, z: number, L: number, W: number): string | null {
  if (Math.abs(x) > L / 2 || Math.abs(z) > W / 2) return null;
  if (kind === "fitness") return rects.find((r) => x >= r.rect[0] && x <= r.rect[2])?.id ?? null;
  if (rects.length === 1 || Math.abs(x) < L * 0.08) return rects[0]?.id ?? null; // mijlocul = teren întreg
  return x < 0 ? "half-a" : "half-b";
}

/* ─────────────────────────── Marcaje ─────────────────────────── */

function courtMarkings(kind: CourtKind, PL: number, PW: number, L: number, W: number) {
  const ox = (PL - L) / 2;
  const oy = (PW - W) / 2;
  const cy = oy + W / 2;
  switch (kind) {
    case "basketball":
      return markingsTexture(PL, PW, ({ line, rect, arc }) => {
        rect(ox, oy, L, W);
        line(ox + L / 2, oy, ox + L / 2, oy + W);
        arc(ox + L / 2, cy, 1.8);
        for (const side of [0, 1]) {
          const bx = side ? ox + L : ox;
          const d = side ? -1 : 1;
          const rim = bx + d * 1.575;
          rect(side ? bx - 5.8 : bx, cy - 2.45, 5.8, 4.9); // zona de 3 secunde
          arc(bx + d * 5.8, cy, 1.8); // cercul aruncărilor libere
          // linia de 3 puncte: drepte paralele + arc de 6,75 m
          line(bx, cy - 6.6, bx + d * 2.99, cy - 6.6);
          line(bx, cy + 6.6, bx + d * 2.99, cy + 6.6);
          const a = Math.asin(6.6 / 6.75);
          arc(rim, cy, 6.75, side ? Math.PI - a : -a, side ? Math.PI + a : a);
          arc(rim, cy, 1.25, side ? Math.PI / 2 : -Math.PI / 2, side ? Math.PI * 1.5 : Math.PI / 2); // semicercul fără șarjă
        }
      });
    case "tennis":
      return markingsTexture(PL, PW, ({ line, rect }) => {
        rect(ox, oy, L, W); // dublu
        line(ox, oy + 1.37, ox + L, oy + 1.37); // culoarele de dublu
        line(ox, oy + W - 1.37, ox + L, oy + W - 1.37);
        line(ox + L / 2 - 6.4, oy + 1.37, ox + L / 2 - 6.4, oy + W - 1.37); // liniile de serviciu
        line(ox + L / 2 + 6.4, oy + 1.37, ox + L / 2 + 6.4, oy + W - 1.37);
        line(ox + L / 2 - 6.4, cy, ox + L / 2 + 6.4, cy); // linia centrală de serviciu
        line(ox, cy, ox + 0.15, cy);
        line(ox + L - 0.15, cy, ox + L, cy);
      }, "#ffffff", 0.06);
    case "volleyball":
      return markingsTexture(PL, PW, ({ line, rect }) => {
        rect(ox, oy, L, W);
        line(ox + L / 2, oy, ox + L / 2, oy + W);
        line(ox + L / 2 - 3, oy, ox + L / 2 - 3, oy + W); // linia de atac
        line(ox + L / 2 + 3, oy, ox + L / 2 + 3, oy + W);
      }, "#ffffff", 0.06);
    case "handball":
      return markingsTexture(PL, PW, ({ line, rect, arc, ctx, m }) => {
        rect(ox, oy, L, W);
        line(ox + L / 2, oy, ox + L / 2, oy + W);
        arc(ox + L / 2, cy, 1.5);
        for (const side of [0, 1]) {
          const gx = side ? ox + L : ox;
          const d = side ? -1 : 1;
          // semicercul de 6 m (din doi stâlpi ai porții) și linia punctată de 9 m
          for (const [r, dashed] of [
            [6, false],
            [9, true],
          ] as const) {
            ctx.setLineDash(dashed ? [0.3 * m, 0.3 * m] : []);
            arc(gx, cy - 1.5, r, side ? Math.PI : -Math.PI / 2, side ? Math.PI * 1.5 : 0);
            arc(gx, cy + 1.5, r, side ? Math.PI / 2 : 0, side ? Math.PI : Math.PI / 2);
            line(gx + d * r, cy - 1.5, gx + d * r, cy + 1.5);
          }
          ctx.setLineDash([]);
          line(gx + d * 7, cy - 0.5, gx + d * 7, cy + 0.5); // linia de 7 m
        }
      });
    case "fitness":
      // contururile zonelor sălii, cu bandă galbenă de siguranță
      return markingsTexture(PL, PW, ({ rect }) => {
        const [a, b] = GYM_SPLIT;
        rect(0.4, 0.4, a + L / 2 - 0.8, W - 0.8);
        rect(a + L / 2 + 0.4, 0.4, b - a - 0.8, W - 0.8);
        rect(b + L / 2 + 0.4, 0.4, L / 2 - b - 0.8, W - 0.8);
      }, "#facc15", 0.1);
  }
}
