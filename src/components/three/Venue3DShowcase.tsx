import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useReducedMotion } from "framer-motion";
import { Layers, Move3d, MousePointer2, RotateCcw } from "lucide-react";
import * as THREE from "three";
import { useFinePointer } from "@/components/motion/useFinePointer";
import { cn } from "@/lib/utils";
import { createShowcaseState, ShowcaseContext, useShowcase, type SceneProps, type ShowcaseMode, type ShowcaseState } from "./showcaseStore";
import { getVenueDims, VENUE_LABEL, VENUE_LAYERS, type VenueDims, type VenueKind } from "./venues";

gsap.registerPlugin(ScrollTrigger);

const FootballPitch3D = lazy(() => import("./FootballPitch3D"));
const Court3DExplorer = lazy(() => import("./Court3DExplorer"));
const Pool3D = lazy(() => import("./Pool3D"));

export interface Venue3DShowcaseProps extends SceneProps {
  kind: VenueKind;
  className?: string;
}

/** Ce folosim din OrbitControls (drei îl înregistrează ca `controls` implicit) */
type OrbitLike = { enabled: boolean; target: THREE.Vector3; update: () => void };

const STAGES = [
  { label: "Asamblat", value: 0 },
  { label: "Semi-explodat", value: 0.5 },
  { label: "Explodat", value: 1 },
] as const;

const stageOf = (explode: number) => (explode < 0.25 ? 0 : explode < 0.75 ? 1 : 2);

/** Derularea prin secțiune → cât de desfăcute sunt straturile: se desfac spre mijloc, apoi se reasamblează */
function storyExplode(p: number) {
  const t = THREE.MathUtils.clamp((p - 0.04) / 0.92, 0, 1);
  return THREE.MathUtils.clamp(Math.sin(Math.PI * t) * 1.35, 0, 1);
}

/**
 * Vederea 3D a unei facilități: straturile se desfac pe măsură ce secțiunea traversează ecranul
 * (GSAP ScrollTrigger), cu un mod „Explorează” în care camera se rotește liber (OrbitControls).
 */
export default function Venue3DShowcase({ kind, className, ...scene }: Venue3DShowcaseProps) {
  const reduce = useReducedMotion() ?? false;
  const finePointer = useFinePointer();
  const state = useMemo(() => createShowcaseState(reduce), []); // eslint-disable-line react-hooks/exhaustive-deps
  state.reduce = reduce;

  const dims = useMemo(() => getVenueDims(kind, scene.zones.length), [kind, scene.zones.length]);
  const layers = VENUE_LAYERS[kind];

  const sectionRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  // progresul la care s-a ales manual o treaptă; derularea preia din nou controlul după un pas
  const manualAt = useRef<number | null>(null);
  const [mode, setModeState] = useState<ShowcaseMode>("story");
  const [stage, setStage] = useState(0);
  const [visible, setVisible] = useState(true);
  const [lost, setLost] = useState(false);

  const applyExplode = (v: number) => {
    state.explode = v;
    setStage(stageOf(v));
  };

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top 92%",
      end: "bottom 8%",
      onUpdate: (self) => {
        const p = self.progress;
        state.progress = p;
        if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
        if (manualAt.current !== null && Math.abs(p - manualAt.current) > 0.08) manualAt.current = null;
        if (manualAt.current === null && state.mode === "story" && !state.reduce) {
          state.explode = storyExplode(p);
          setStage((s) => (s === stageOf(state.explode) ? s : stageOf(state.explode)));
        }
      },
    });
    st.refresh();
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "120px" });
    io.observe(el);
    return () => {
      st.kill();
      io.disconnect();
    };
  }, [state]);

  const setMode = (m: ShowcaseMode) => {
    state.mode = m;
    setModeState(m);
    if (m === "story") {
      manualAt.current = null;
      state.returnUntil = performance.now() + 1200;
      if (!reduce) applyExplode(storyExplode(state.progress));
    }
  };

  const chooseStage = (v: number) => {
    manualAt.current = state.progress;
    applyExplode(v);
  };

  return (
    <div
      ref={sectionRef}
      className={cn(
        "relative h-[340px] overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-slate-200/70 via-slate-50 to-white sm:h-[440px] lg:h-[480px]",
        className
      )}
    >
      <CanvasErrorBoundary fallback={<Unavailable />}>
        {lost ? (
          <Unavailable />
        ) : (
          <Canvas
            shadows={{ type: THREE.PCFShadowMap }}
            dpr={[1, 2]}
            frameloop={visible ? "always" : "never"}
            camera={{ fov: 35, near: 0.5, far: 500, position: [0, 40, 60] }}
            gl={{ antialias: true, powerPreference: "high-performance" }}
            style={{ touchAction: mode === "story" ? "pan-y" : "none" }}
            onCreated={({ gl }) => {
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.domElement.addEventListener("webglcontextlost", (e) => {
                e.preventDefault();
                setLost(true);
              });
            }}
          >
            <ShowcaseContext.Provider value={state}>
              <ExplodeDriver />
              <Lighting dims={dims} kind={kind} />
              <Suspense fallback={null}>
                {kind === "football" ? (
                  <FootballPitch3D {...scene} />
                ) : kind === "pool" ? (
                  <Pool3D {...scene} />
                ) : (
                  <Court3DExplorer kind={kind} {...scene} />
                )}
              </Suspense>
              <CameraRig dims={dims} layerCount={layers.length} />
              {mode === "explore" && <ExploreControls dims={dims} />}
              {finePointer && (
                <ContactShadows
                  position={[0, kind === "pool" ? -1.92 : -0.88, 0]}
                  scale={Math.max(...dims.plate) * 1.5}
                  resolution={256}
                  blur={2.6}
                  opacity={0.42}
                  far={dims.gap * layers.length + 14}
                  color="#0b1b36"
                />
              )}
            </ShowcaseContext.Provider>
          </Canvas>
        )}
      </CanvasErrorBoundary>

      {/* ───── HUD ───── */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-slate-900/5">
        <div ref={barRef} className="h-full origin-left scale-x-0 bg-primary" />
      </div>

      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 sm:left-4 sm:top-4">
        <span className="rounded-full border border-white/70 bg-white/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-foreground shadow-xs backdrop-blur-md">
          3D · {VENUE_LABEL[kind]}
        </span>
      </div>

      <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full border border-white/70 bg-white/85 p-1 shadow-xs backdrop-blur-md sm:right-4 sm:top-4">
        <HudButton
          label={mode === "story" ? "Explorează liber (rotire și zoom)" : "Înapoi la derulare"}
          active={mode === "explore"}
          onClick={() => setMode(mode === "story" ? "explore" : "story")}
        >
          {mode === "story" ? <Move3d className="h-4 w-4" /> : <MousePointer2 className="h-4 w-4" />}
        </HudButton>
        <HudButton
          label={stage === 0 ? "Desface straturile" : "Asamblează"}
          active={stage > 0}
          onClick={() => chooseStage(stage === 0 ? 1 : 0)}
        >
          <Layers className="h-4 w-4" />
        </HudButton>
        <HudButton label="Resetează camera" onClick={() => (state.returnUntil = performance.now() + 1200)}>
          <RotateCcw className="h-4 w-4" />
        </HudButton>
      </div>

      {/* legenda straturilor, vizibilă când sunt desfăcute */}
      <ol
        aria-label="Straturi"
        className={cn(
          "pointer-events-none absolute left-3 top-1/2 hidden -translate-y-1/2 space-y-1.5 transition-opacity duration-300 sm:left-4 md:block",
          stage === 0 ? "opacity-0" : "opacity-100"
        )}
      >
        {layers.map((name, i) => (
          <li key={name} className="flex w-fit items-center gap-2 rounded-full bg-white/85 py-0.5 pl-0.5 pr-2.5 text-[11px] font-semibold text-foreground shadow-xs backdrop-blur-md">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[9px] font-black text-primary shadow-xs ring-1 ring-border">
              {i + 1}
            </span>
            {name}
          </li>
        ))}
      </ol>

      <div
        role="radiogroup"
        aria-label="Straturi"
        className="absolute bottom-3 left-3 flex rounded-full border border-white/70 bg-white/85 p-0.5 shadow-xs backdrop-blur-md sm:bottom-4 sm:left-4"
      >
        {STAGES.map((s, i) => (
          <button
            key={s.label}
            type="button"
            role="radio"
            aria-checked={stage === i}
            onClick={() => chooseStage(s.value)}
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-primary sm:px-3",
              stage === i ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      <p className="pointer-events-none absolute bottom-4 right-4 hidden text-[11px] font-medium text-muted-foreground sm:block">
        {mode === "story" ? "Derulează pagina pentru a desface straturile" : "Trage pentru rotire · rotița pentru zoom"}
      </p>
    </div>
  );
}

function HudButton({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-primary",
        active ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-100 hover:text-primary"
      )}
    >
      {children}
    </button>
  );
}

function Unavailable() {
  return (
    <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
      Vederea 3D nu este disponibilă pe acest dispozitiv. Poți alege zona din lista de mai jos.
    </div>
  );
}

class CanvasErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/* ─────────────────────────── În scenă ─────────────────────────── */

/** Amortizează valoarea de explodare, comună tuturor straturilor */
function ExplodeDriver() {
  const s = useShowcase();
  useFrame((_, dt) => {
    s.explodeSmooth = s.reduce ? s.explode : THREE.MathUtils.damp(s.explodeSmooth, s.explode, 3.5, Math.min(dt, 0.1));
  });
  return null;
}

function Lighting({ dims, kind }: { dims: VenueDims; kind: VenueKind }) {
  const span = Math.max(...dims.plate);
  const light = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    const l = light.current;
    if (!l) return;
    const c = l.shadow.camera;
    c.left = c.bottom = -span * 0.75;
    c.right = c.top = span * 0.75;
    c.near = 1;
    c.far = span * 4;
    c.updateProjectionMatrix();
  }, [span]);
  return (
    <>
      <ambientLight intensity={0.35} />
      <hemisphereLight args={["#e0f2fe", "#64748b", 0.45]} />
      <directionalLight
        ref={light}
        position={[span * 0.45, span * 1.1, span * 0.6]}
        intensity={kind === "fitness" ? 1.6 : 2.2}
        color="#fff6e8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      {/* mediu de lumină local (fără HDR descărcat: CSP-ul permite doar 'self') */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[24, 24, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-14, 5, -8]} rotation-y={Math.PI / 3} scale={[14, 5, 1]} color="#dbeafe" />
        <Lightformer form="rect" intensity={1.4} position={[14, 4, 8]} rotation-y={-Math.PI / 1.5} scale={[14, 5, 1]} color="#fff7ed" />
        <Lightformer form="ring" intensity={0.8} position={[0, 3, 16]} scale={6} />
      </Environment>
    </>
  );
}

/**
 * Camera: în modul „derulare” e condusă de progres (rotire ușoară în jurul terenului, coborâre
 * când straturile se desfac); în modul „explorează” o preia OrbitControls.
 */
function CameraRig({ dims, layerCount }: { dims: VenueDims; layerCount: number }) {
  const s = useShowcase();
  const { camera, size, controls } = useThree();
  const target = useRef(new THREE.Vector3());
  const desired = useRef(new THREE.Vector3());
  const desiredTarget = useRef(new THREE.Vector3());
  const first = useRef(true);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const cam = camera as THREE.PerspectiveCamera;
    const returning = performance.now() < s.returnUntil;
    const orbit = controls as unknown as OrbitLike | null;
    if (s.mode === "explore" && !returning) {
      if (orbit) orbit.enabled = true;
      return;
    }
    if (orbit) orbit.enabled = false;

    const [PL, PW] = dims.plate;
    const e = s.explodeSmooth;
    const p = s.reduce || s.mode === "explore" ? 0.5 : s.progress;
    const az = dims.az + THREE.MathUtils.lerp(-0.5, 0.5, p);
    const pol = 0.86 + 0.2 * e;
    const stackH = (layerCount - 1) * dims.gap * e;
    const aspect = size.width / Math.max(size.height, 1);
    const fov = THREE.MathUtils.degToRad(cam.fov);
    // înălțimea proiectată: adâncimea plăcii + stiva de straturi + echipamentele de sus
    const vertical = PW * Math.cos(pol) + (stackH + dims.height) * Math.sin(pol);
    // pe ecrane înguste se acceptă tăierea ușoară a marginilor plăcii
    const horizontal = (PL * (aspect < 1 ? 0.82 : 1)) / Math.max(aspect, 0.55);
    let R = ((Math.max(vertical, horizontal) * 0.5) / Math.tan(fov / 2)) * 1.32;
    const focus = s.focus;
    if (focus) R *= 0.92;

    desiredTarget.current.set(focus ? focus[0] * 0.3 : 0, stackH * 0.45, focus ? focus[1] * 0.3 : 0);
    desired.current.set(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az)).multiplyScalar(R).add(desiredTarget.current);

    if (first.current || s.reduce) {
      first.current = false;
      target.current.copy(desiredTarget.current);
      cam.position.copy(desired.current);
    } else {
      const k = returning ? 5 : 3;
      target.current.x = THREE.MathUtils.damp(target.current.x, desiredTarget.current.x, k, dt);
      target.current.y = THREE.MathUtils.damp(target.current.y, desiredTarget.current.y, k, dt);
      target.current.z = THREE.MathUtils.damp(target.current.z, desiredTarget.current.z, k, dt);
      cam.position.x = THREE.MathUtils.damp(cam.position.x, desired.current.x, k, dt);
      cam.position.y = THREE.MathUtils.damp(cam.position.y, desired.current.y, k, dt);
      cam.position.z = THREE.MathUtils.damp(cam.position.z, desired.current.z, k, dt);
    }
    cam.lookAt(target.current);
    s.lookAt = [target.current.x, target.current.y, target.current.z];
    if (orbit) {
      orbit.target.copy(target.current);
      orbit.update();
    }
  });
  return null;
}

function ExploreControls({ dims }: { dims: VenueDims }) {
  const s: ShowcaseState = useShowcase();
  const span = Math.max(...dims.plate);
  // ținta inițială = unde privea camera, ca trecerea în modul liber să nu sară
  const [initialTarget] = useState(() => new THREE.Vector3(...s.lookAt));
  return (
    <OrbitControls
      makeDefault
      target={initialTarget}
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minPolarAngle={0.15}
      maxPolarAngle={1.42}
      minDistance={span * 0.35}
      maxDistance={span * 3}
      rotateSpeed={0.7}
      zoomSpeed={0.8}
    />
  );
}
