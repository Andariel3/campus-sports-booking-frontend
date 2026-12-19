import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { SurfaceKind, VenueKind } from "./venues";

// Texturi PBR generate pe canvas (fără fișiere descărcate: CSP-ul aplicației permite doar 'self').
// Fiecare suprafață are hartă de culoare + hartă de relief / rugozitate, ca să reacționeze la lumină.

type Ctx = CanvasRenderingContext2D;

/** PRNG determinist (mulberry32): aceleași texturi la fiecare încărcare */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w: number, h: number, draw: (ctx: Ctx, w: number, h: number) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  draw(ctx, w, h);
  return c;
}

function toTexture(
  c: HTMLCanvasElement,
  { color = true, repeat = [1, 1] as [number, number] } = {}
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Zgomot granulat: puncte mici cu luminozitate aleatoare (pentru relief și variație de culoare) */
function speckle(ctx: Ctx, w: number, h: number, count: number, seed: number, alpha = 0.18, size = 1.5) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const v = Math.floor(r() * 255);
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    ctx.fillRect(r() * w, r() * h, size * (0.5 + r()), size * (0.5 + r()));
  }
}

function noiseMap(seed: number, size = 256, base = 128, count = 9000, alpha = 0.5) {
  return canvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = `rgb(${base},${base},${base})`;
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, count, seed, alpha, 1.4);
  });
}

export interface PBRSet {
  map: THREE.Texture;
  bumpMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
  emissiveMap?: THREE.Texture;
}

export function disposeSet(set: PBRSet | Record<string, THREE.Texture | undefined>) {
  Object.values(set).forEach((t) => t?.dispose());
}

/* ─────────────────────────── Suprafețe ─────────────────────────── */

/** Gazon cu dungi de tundere (pe lungimea terenului) și fire granulate în relief */
export function turfTexture(stripes = 12): PBRSet {
  const map = canvas(1024, 512, (ctx, w, h) => {
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 ? "#3f8a3a" : "#4a9a43";
      ctx.fillRect(i * sw, 0, sw + 1, h);
    }
    speckle(ctx, w, h, 60000, 11, 0.12, 1.2);
  });
  return {
    map: toTexture(map),
    bumpMap: toTexture(noiseMap(12, 256, 120, 14000, 0.9), { color: false, repeat: [14, 7] }),
  };
}

/** Parchet din arțar: scânduri decalate, fibră longitudinală și rosturi întunecate */
export function hardwoodTexture(): PBRSet {
  const W = 1024;
  const H = 1024;
  const rows = 16;
  const plankH = H / rows;
  const r = rng(21);
  const tones = ["#d9a46a", "#d29a5e", "#dcab73", "#cf9558", "#d6a066"];
  const map = canvas(W, H, (ctx) => {
    for (let row = 0; row < rows; row++) {
      let x = -r() * 300;
      while (x < W) {
        const len = 220 + r() * 260;
        ctx.fillStyle = tones[Math.floor(r() * tones.length)];
        ctx.fillRect(x, row * plankH, len, plankH);
        // fibra lemnului
        for (let g = 0; g < 7; g++) {
          ctx.strokeStyle = `rgba(120,70,30,${0.05 + r() * 0.08})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          const y = row * plankH + r() * plankH;
          ctx.moveTo(x, y);
          ctx.bezierCurveTo(x + len * 0.3, y + (r() - 0.5) * 6, x + len * 0.6, y + (r() - 0.5) * 6, x + len, y);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(70,40,15,0.55)";
        ctx.fillRect(x, row * plankH, 2, plankH);
        x += len;
      }
      ctx.fillStyle = "rgba(70,40,15,0.5)";
      ctx.fillRect(0, row * plankH, W, 1.5);
    }
  });
  const bump = canvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#8a8a8a";
    ctx.fillRect(0, 0, w, h);
    for (let row = 0; row <= rows; row++) {
      ctx.fillStyle = "#303030";
      ctx.fillRect(0, (row * h) / rows, w, 1);
    }
    speckle(ctx, w, h, 4000, 22, 0.25, 1);
  });
  return {
    map: toTexture(map, { repeat: [2, 2] }),
    bumpMap: toTexture(bump, { color: false, repeat: [2, 2] }),
    roughnessMap: toTexture(noiseMap(23, 256, 90, 6000, 0.3), { color: false, repeat: [4, 4] }),
  };
}

/** Acril (tenis, hard-court): culoare plină cu granulație fină de cuarț */
export function acrylicTexture(color: string, seed = 31): PBRSet {
  const map = canvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 30000, seed, 0.08, 1);
  });
  return {
    map: toTexture(map, { repeat: [6, 6] }),
    bumpMap: toTexture(noiseMap(seed + 1, 256, 128, 20000, 0.7), { color: false, repeat: [16, 16] }),
  };
}

/** Zgură: cărămiziu cu pete de umiditate și urme de periere */
export function clayTexture(): PBRSet {
  const r = rng(41);
  const map = canvas(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = "#c2633a";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 40 + r() * 110;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(${r() > 0.5 ? "170,84,50" : "214,128,84"},0.12)`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = `rgba(255,220,200,${r() * 0.04})`;
      ctx.fillRect(0, y, w, 1);
    }
    speckle(ctx, w, h, 50000, 42, 0.14, 1.3);
  });
  return {
    map: toTexture(map, { repeat: [2, 2] }),
    bumpMap: toTexture(noiseMap(43, 256, 128, 22000, 0.9), { color: false, repeat: [12, 12] }),
  };
}

/** Nisip (volei pe plajă) */
export function sandTexture(): PBRSet {
  const map = canvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#e2c48f";
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 70000, 51, 0.22, 1.4);
  });
  return {
    map: toTexture(map, { repeat: [5, 5] }),
    bumpMap: toTexture(noiseMap(52, 256, 128, 30000, 1), { color: false, repeat: [10, 10] }),
  };
}

/** Plăci de cauciuc (sală de fitness): pătrate de 1 m cu granule colorate EPDM */
export function rubberTexture(): PBRSet {
  const map = canvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#24272d";
    ctx.fillRect(0, 0, w, h);
    const r = rng(61);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = ["#3b4250", "#4b5563", "#1e40af"][Math.floor(r() * 3)];
      ctx.fillRect(r() * w, r() * h, 2, 2);
    }
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, w, h);
  });
  return {
    map: toTexture(map, { repeat: [20, 14] }),
    bumpMap: toTexture(noiseMap(62, 256, 128, 9000, 0.7), { color: false, repeat: [20, 14] }),
  };
}

/** Faianță de bazin: plăci mici cu rosturi albe, liniile negre de culoar pe fund și caustice */
export function poolTileTexture(laneCount: number): PBRSet {
  const W = 2048;
  const H = Math.round((W * laneCount * 2.5) / 25);
  const map = canvas(W, H, (ctx, w, h) => {
    const tile = w / 100; // plăci de 25 cm
    const r = rng(71);
    for (let x = 0; x < w; x += tile) {
      for (let y = 0; y < h; y += tile) {
        const v = 200 + Math.floor(r() * 25);
        ctx.fillStyle = `rgb(${v - 70},${v - 8},${v + 20})`;
        ctx.fillRect(x, y, tile, tile);
      }
    }
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 1.2;
    for (let x = 0; x <= w; x += tile) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += tile) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // liniile de ghidaj (T la capete), câte una pe mijlocul fiecărui culoar
    ctx.fillStyle = "#0b1b36";
    const laneH = h / laneCount;
    const lw = laneH * 0.1;
    for (let i = 0; i < laneCount; i++) {
      const y = laneH * (i + 0.5);
      ctx.fillRect(w * 0.08, y - lw / 2, w * 0.84, lw);
      ctx.fillRect(w * 0.08, y - laneH * 0.2, lw, laneH * 0.4);
      ctx.fillRect(w * 0.92 - lw, y - laneH * 0.2, lw, laneH * 0.4);
    }
  });
  return {
    map: toTexture(map),
    roughnessMap: toTexture(noiseMap(72, 128, 70, 2000, 0.2), { color: false, repeat: [40, 20] }),
    emissiveMap: causticsTexture(),
  };
}

/** Rețea de caustice (lumina refractată de valuri pe fundul bazinului), animată prin offset */
export function causticsTexture(): THREE.CanvasTexture {
  const c = canvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    const r = rng(81);
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineCap = "round";
    for (let i = 0; i < 70; i++) {
      ctx.lineWidth = 1 + r() * 3;
      ctx.beginPath();
      const x = r() * w;
      const y = r() * h;
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        ctx.quadraticCurveTo(x + (r() - 0.5) * 160, y + (r() - 0.5) * 160, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140);
      }
      ctx.stroke();
    }
  });
  return toTexture(c, { color: false, repeat: [6, 3] });
}

export function concreteTexture(): PBRSet {
  const map = canvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#a8a39b";
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 40000, 91, 0.16, 1.6);
  });
  return {
    map: toTexture(map, { repeat: [4, 4] }),
    bumpMap: toTexture(noiseMap(92, 256, 128, 18000, 0.8), { color: false, repeat: [8, 8] }),
  };
}

export function gravelTexture(): PBRSet {
  const r = rng(101);
  const map = canvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#6f6a62";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) {
      const v = 90 + Math.floor(r() * 110);
      ctx.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
      ctx.beginPath();
      ctx.ellipse(r() * w, r() * h, 2 + r() * 6, 2 + r() * 5, r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return {
    map: toTexture(map, { repeat: [6, 3] }),
    bumpMap: toTexture(noiseMap(102, 256, 128, 6000, 1), { color: false, repeat: [6, 3] }),
  };
}

/** Pernă elastică (sub parchet / acril): spumă granulată neagră */
export function cushionTexture(): PBRSet {
  const map = canvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#2a2d33";
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 9000, 111, 0.3, 1.5);
  });
  return { map: toTexture(map, { repeat: [8, 4] }) };
}

export function surfaceTexture(surface: SurfaceKind, kind: VenueKind): PBRSet {
  switch (surface) {
    case "turf":
      return turfTexture();
    case "hardwood":
      return hardwoodTexture();
    case "clay":
      return clayTexture();
    case "sand":
      return sandTexture();
    case "rubber":
      return rubberTexture();
    case "tiles":
      return poolTileTexture(6);
    case "acrylic":
      return acrylicTexture(kind === "tennis" ? "#2f6fb0" : kind === "volleyball" ? "#d9733b" : "#3b7a57");
  }
}

/* ─────────────────────────── Marcaje ─────────────────────────── */

/** Pictor în metri: (0,0) = colțul terenului, x pe lungime, y pe lățime */
type Painter = (p: {
  ctx: Ctx;
  m: number; // pixeli pe metru
  L: number; // lungime (m)
  W: number; // lățime (m)
  line: (x1: number, y1: number, x2: number, y2: number) => void;
  rect: (x: number, y: number, w: number, h: number) => void;
  arc: (x: number, y: number, r: number, a0?: number, a1?: number) => void;
  dot: (x: number, y: number, r: number) => void;
}) => void;

/** Textură transparentă cu liniile terenului; lățimea liniei în metri */
export function markingsTexture(L: number, W: number, paint: Painter, color = "#ffffff", lineM = 0.08): THREE.CanvasTexture {
  const px = 2048;
  const m = px / L;
  const c = canvas(px, Math.round(W * m), (ctx) => {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(2, lineM * m);
    ctx.lineCap = "square";
    const line = (x1: number, y1: number, x2: number, y2: number) => {
      ctx.beginPath();
      ctx.moveTo(x1 * m, y1 * m);
      ctx.lineTo(x2 * m, y2 * m);
      ctx.stroke();
    };
    const rect = (x: number, y: number, w: number, h: number) => ctx.strokeRect(x * m, y * m, w * m, h * m);
    const arc = (x: number, y: number, r: number, a0 = 0, a1 = Math.PI * 2) => {
      ctx.beginPath();
      ctx.arc(x * m, y * m, r * m, a0, a1);
      ctx.stroke();
    };
    const dot = (x: number, y: number, r: number) => {
      ctx.beginPath();
      ctx.arc(x * m, y * m, r * m, 0, Math.PI * 2);
      ctx.fill();
    };
    paint({ ctx, m, L, W, line, rect, arc, dot });
  });
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Etichetă cu text (numere pe blocurile de start, marcaje de adâncime) */
export function labelTexture(text: string, { bg = "#0b1b36", fg = "#ffffff", w = 256, h = 128 } = {}): THREE.CanvasTexture {
  const c = canvas(w, h, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = fg;
    ctx.font = `900 ${Math.round(h * 0.62)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, w / 2, h / 2 + h * 0.04);
  });
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Benzi de lumină pentru efectul de „sweep” (gradient transversal) */
export function sweepTexture(): THREE.CanvasTexture {
  const c = canvas(256, 8, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, "rgba(255,255,255,0.9)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  return toTexture(c, { color: false });
}

/** Creează o dată texturile și le eliberează la demontare (R3F nu le eliberează singur) */
export function useTextureSet<T extends PBRSet | Record<string, THREE.Texture | undefined>>(
  factory: () => T,
  deps: readonly unknown[]
): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const set = useMemo(factory, deps);
  useEffect(() => () => disposeSet(set), [set]);
  return set;
}
