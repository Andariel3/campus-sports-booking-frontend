import { type ReactNode, type PointerEvent } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { useFinePointer } from "./useFinePointer";
import { cn } from "@/lib/utils";

const SPRING = { stiffness: 220, damping: 22, mass: 0.6 };

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  /** Unghiul maxim de înclinare, în grade */
  max?: number;
}

/**
 * Card cu înclinare 3D după cursor. Activ doar pe dispozitive cu mouse (hover + pointer fin);
 * pe touch și cu prefers-reduced-motion rămâne un container simplu.
 */
export function TiltCard({ children, className, max = 6 }: TiltCardProps) {
  const finePointer = useFinePointer();
  const reduce = useReducedMotion();
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(py, [0, 1], [max, -max]), SPRING);
  const rotateY = useSpring(useTransform(px, [0, 1], [-max, max]), SPRING);

  if (!finePointer || reduce) {
    return <div className={className}>{children}</div>;
  }

  function onMove(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  }

  function onLeave() {
    px.set(0.5);
    py.set(0.5);
  }

  return (
    <div className={cn("[perspective:1000px]", className)}>
      <motion.div
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        className="h-full will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}

export default TiltCard;
