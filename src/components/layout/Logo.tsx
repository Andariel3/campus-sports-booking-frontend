import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  tone?: "ink" | "paper";
}

export function Logo({ className = "", tone = "ink" }: LogoProps) {
  return (
    <Link
      to="/"
      aria-label="USV Sport · pagina principală"
      className={cn(
        "group inline-flex items-baseline gap-1.5 leading-none",
        tone === "ink" ? "text-ink" : "text-paper",
        className
      )}
    >
      <span className="font-display text-[22px] font-extrabold tracking-[-0.04em]">USV</span>{" "}
      <span
        aria-hidden="true"
        className="inline-block h-[7px] w-[7px] translate-y-[-1px] rounded-full bg-primary transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-125"
      />{" "}
      <span className="font-display text-[22px] font-medium tracking-[-0.03em] opacity-80">Sport</span>
    </Link>
  );
}

export default Logo;
