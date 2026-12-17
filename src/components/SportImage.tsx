import { useState } from "react";
import { CircleDot, Dumbbell, Goal, Waves, type LucideIcon } from "lucide-react";
import { getSportPhoto, type SportKind } from "@/lib/sportImages";
import { cn } from "@/lib/utils";

const FALLBACK: Record<SportKind, { icon: LucideIcon; tone: string }> = {
  fotbal: { icon: Goal, tone: "from-emerald-700 to-emerald-900" },
  tenis: { icon: CircleDot, tone: "from-sky-700 to-sky-900" },
  inot: { icon: Waves, tone: "from-cyan-700 to-blue-900" },
  baschet: { icon: Dumbbell, tone: "from-amber-700 to-orange-900" },
};

interface SportImageProps {
  sport?: string;
  type?: string;
  /** Lățimea afișată, pentru alegerea variantei din srcSet */
  sizes: string;
  /** Implicit: descrierea fotografiei; "" pentru o imagine decorativă */
  alt?: string;
  className?: string;
  priority?: boolean;
}

/**
 * Fotografia facilității (WebP 640/1280 cu srcSet). Spațiul e rezervat prin width/height,
 * iar dacă fișierul nu se încarcă apare un fundal în culoarea sportului cu pictograma lui.
 */
export function SportImage({ sport, type, sizes, alt, className, priority = false }: SportImageProps) {
  const photo = getSportPhoto(sport, type);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (failedSrc === photo.src) {
    const { icon: Icon, tone } = FALLBACK[photo.kind];
    return (
      <div
        role={alt === "" ? undefined : "img"}
        aria-label={alt === "" ? undefined : (alt ?? photo.alt)}
        aria-hidden={alt === "" ? true : undefined}
        className={cn("flex items-center justify-center bg-gradient-to-br text-white/70", tone, className)}
      >
        <Icon className="h-10 w-10" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={photo.src}
      srcSet={photo.srcSet}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={alt ?? photo.alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      onError={() => setFailedSrc(photo.src)}
      className={className}
    />
  );
}

export default SportImage;
