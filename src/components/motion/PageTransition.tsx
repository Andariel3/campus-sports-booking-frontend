import { type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";

/**
 * Intrare scurtă la schimbarea paginii (opacitate + 8px). Fără animație de ieșire,
 * ca navigarea să nu aștepte; MotionConfig reducedMotion="user" o reduce la opacitate.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
    >
      {children}
    </motion.div>
  );
}

export default PageTransition;
