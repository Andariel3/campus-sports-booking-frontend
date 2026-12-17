import { useRef, type ReactNode, type PointerEvent } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { useFinePointer } from "./useFinePointer";
import { cn } from "@/lib/utils";

const SPRING = { stiffness: 120, damping: 20, mass: 0.8 };

/**
 * Hero cu perspectivă: panoul se înclină ușor după mouse și coboară/se rotește puțin la derulare.
 * Pe touch rămâne doar efectul de derulare; cu prefers-reduced-motion nu se mișcă deloc.
 */
export function HeroParallax({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const finePointer = useFinePointer();
  const reduce = useReducedMotion();

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const scrollY = useTransform(scrollYProgress, [0, 1], [0, 60]);
  const scrollTilt = useTransform(scrollYProgress, [0, 1], [0, 8]);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const pointerX = useSpring(useTransform(mx, [-0.5, 0.5], [-5, 5]), SPRING);
  const pointerY = useSpring(useTransform(my, [-0.5, 0.5], [4, -4]), SPRING);
  const rotateX = useTransform(() => scrollTilt.get() + pointerY.get());

  if (reduce) {
    return (
      <div ref={ref} className={className}>
        {children}
      </div>
    );
  }

  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (!finePointer) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  }

  function onLeave() {
    mx.set(0);
    my.set(0);
  }

  return (
    <div
      ref={ref}
      className={cn("[perspective:1400px]", className)}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <motion.div
        style={{ y: scrollY, rotateX, rotateY: pointerX, transformStyle: "preserve-3d" }}
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}

export default HeroParallax;
