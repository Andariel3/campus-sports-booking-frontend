import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useShowcase } from "./showcaseStore";

interface ExplodedLayerProps {
  /** 0 = stratul de jos (nu se mișcă); straturile de deasupra urcă proporțional */
  index: number;
  gap: number;
  children: ReactNode;
}

/** Un strat al vederii explodate: urcă amortizat cu index × gap × explode */
export function ExplodedLayer({ index, gap, children }: ExplodedLayerProps) {
  const ref = useRef<THREE.Group>(null);
  const s = useShowcase();
  useFrame(() => {
    if (!ref.current) return;
    ref.current.position.y = index * gap * s.explodeSmooth;
  });
  return <group ref={ref}>{children}</group>;
}

/** Vizibil doar în vederea explodată (ex. secțiunea prin firele de gazon) */
export function ShowWhenExploded({ from = 0.45, children }: { from?: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const s = useShowcase();
  useFrame(() => {
    if (!ref.current) return;
    const k = THREE.MathUtils.clamp((s.explodeSmooth - from) / (1 - from), 0, 1);
    ref.current.visible = k > 0.01;
    ref.current.scale.setScalar(0.001 + k * 0.999);
  });
  return <group ref={ref}>{children}</group>;
}
