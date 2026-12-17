import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MotionConfig, motion, type Variants } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { apiClient } from "@/api/client";
import type { Resource } from "@/api/types";
import { SportImage } from "@/components/SportImage";
import { useAuth } from "@/features/auth/useAuth";
import { LivePreview } from "@/features/landing/LivePreview";
import { HeroParallax } from "@/components/motion/HeroParallax";
import { Button } from "@/components/ui/button";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

// Intrare eșalonată la derulare: o singură dată per grup, decalaje scurte
const group: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
};
const item: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE_OUT } },
};
const inView = {
  initial: "hidden",
  whileInView: "show",
  viewport: { once: true, margin: "-80px" },
} as const;

const RULES = [
  { value: "3", unit: "rezervări", text: "active pe lună pentru fiecare student" },
  { value: "2", unit: "ore", text: "înainte de start poți anula gratuit din aplicație" },
  { value: "14", unit: "zile", text: "în avans poți bloca un interval" },
  { value: "2", unit: "neprezentări", text: "restricționează automat contul" },
];

const STEPS = [
  {
    title: "Intri cu contul USV",
    text: "Adresa @student.usv.ro îți confirmă automat statutul de student.",
  },
  {
    title: "Alegi baza și ora",
    text: "Vezi orarul real al fiecărei baze și blochezi un interval liber de 1–2 ore.",
  },
  {
    title: "Primești codul",
    text: "Codul unic, de forma #USV-10422, îl arăți la recepție cu 15 minute înainte.",
  },
];

function hours(r: Resource) {
  const open = r.openHour?.slice(0, 5) || "08:00";
  const close = r.closeHour?.slice(0, 5) || "22:00";
  return `${open}–${close}`;
}

export default function HomePage() {
  const { user } = useAuth();

  // Obținem facilitățile direct din backend
  const { data: resources = [], isLoading } = useQuery<Resource[]>({
    queryKey: ["resources"],
    queryFn: async () => apiClient.resources.list(),
  });

  const bookHref = user ? "/rezerva" : "/login";

  return (
    <MotionConfig reducedMotion="user">
      <div className="landing w-full text-ink">
        {/* ────────── 1. HERO ────────── */}
        <section className="mx-auto grid max-w-[1240px] items-center gap-10 px-5 pt-8 pb-16 md:pt-12 lg:min-h-[calc(100svh-64px)] lg:grid-cols-12 lg:gap-12 lg:px-8 lg:pt-6 lg:pb-12">
          <div className="lg:col-span-7">
            <h1 className="text-display text-[clamp(2.75rem,5.6vw,5.25rem)] text-ink">
              <span className="rise block" style={{ ["--d" as string]: "40ms" }}>
                Fotbal, tenis
              </span>
              <span className="rise block" style={{ ["--d" as string]: "110ms" }}>
                și înot în
              </span>
              <span className="rise block text-primary" style={{ ["--d" as string]: "180ms" }}>
                campusul USV.
              </span>
            </h1>

            <p
              className="rise mt-7 max-w-[34rem] text-[17px] leading-[1.6] text-muted-foreground sm:text-lg"
              style={{ ["--d" as string]: "280ms" }}
            >
              Alegi baza, ziua și ora, iar rezervarea e confirmată pe loc. Deschis zilnic între{" "}
              <span className="tabular font-semibold text-ink">08:00 și 22:00</span>, pentru
              studenți și cadre didactice.
            </p>

            <div
              className="rise mt-9 flex flex-wrap items-center gap-3"
              style={{ ["--d" as string]: "360ms" }}
            >
              <Button asChild size="lg" className="group w-full sm:w-auto">
                <Link to={bookHref}>
                  Rezervă un interval
                  <ArrowRight className="transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
                <Link to="/facilitati">Vezi facilitățile</Link>
              </Button>
            </div>

            <dl
              className="rise mt-12 grid max-w-[34rem] grid-cols-3 border-t border-border pt-5 text-[13px]"
              style={{ ["--d" as string]: "440ms" }}
            >
              <div className="pr-3">
                <dt className="text-muted-foreground">Limită</dt>
                <dd className="mt-1 font-semibold">3 rezervări / lună</dd>
              </div>
              <div className="border-l border-border px-3">
                <dt className="text-muted-foreground">Anulare</dt>
                <dd className="mt-1 font-semibold">Gratuită, cu 2 h înainte</dd>
              </div>
              <div className="border-l border-border pl-3">
                <dt className="text-muted-foreground">Program</dt>
                <dd className="mt-1 font-semibold">Până la 14 zile</dd>
              </div>
            </dl>
          </div>

          <div className="rise lg:col-span-5" style={{ ["--d" as string]: "200ms" }}>
            {isLoading ? (
              <div className="aspect-[4/5] w-full animate-pulse rounded-[18px] bg-muted sm:aspect-[5/4] lg:aspect-[4/5] xl:aspect-[5/6]" />
            ) : (
              <HeroParallax>
                <LivePreview resources={resources} isLoggedIn={Boolean(user)} />
              </HeroParallax>
            )}
          </div>
        </section>

        {/* ────────── 2. FACILITĂȚI ────────── */}
        <section className="border-t border-border" aria-labelledby="facilitati-titlu">
          <div className="mx-auto max-w-[1240px] px-5 py-20 lg:px-8 lg:py-28">
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <h2
                id="facilitati-titlu"
                className="max-w-[16ch] font-display text-[clamp(2rem,4vw,3.25rem)] font-extrabold leading-[1] tracking-[-0.03em]"
              >
                Bazele sportive ale campusului
              </h2>
              <p className="max-w-sm text-[15px] leading-relaxed text-muted-foreground">
                Gazon sintetic cu nocturnă, zgură și un bazin acoperit. Fiecare bază are orarul ei,
                actualizat live.
              </p>
            </div>

            <motion.ul {...inView} variants={group} className="mt-12 border-t border-ink/80">
              {isLoading
                ? Array.from({ length: 3 }).map((_, i) => (
                    <li key={i} className="flex gap-5 border-b border-border py-6">
                      <div className="h-24 w-32 animate-pulse rounded-lg bg-muted sm:h-28 sm:w-40" />
                      <div className="flex-1 space-y-3 pt-2">
                        <div className="h-6 w-1/3 animate-pulse rounded bg-muted" />
                        <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
                      </div>
                    </li>
                  ))
                : resources.map((r) => (
                    <motion.li key={r.id} variants={item} className="border-b border-border">
                      <Link
                        to={`/rezerva/${r.id}`}
                        className="group grid grid-cols-[7.5rem_1fr] items-center gap-x-5 gap-y-3 py-6 sm:grid-cols-[10rem_1fr_auto] md:grid-cols-[13rem_1fr_10rem_auto] md:gap-x-8"
                      >
                        <div className="aspect-[4/3] overflow-hidden rounded-lg bg-muted">
                          <SportImage
                            sport={r.sport}
                            type={r.type}
                            sizes="(min-width: 768px) 13rem, (min-width: 640px) 10rem, 7.5rem"
                            className="photo-zoom h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display text-[clamp(1.25rem,2.4vw,2rem)] font-bold leading-[1.05] tracking-[-0.025em] transition-colors duration-200 group-hover:text-primary">
                            {r.name}
                          </h3>
                          <p className="mt-1.5 line-clamp-2 max-w-[48ch] text-sm leading-relaxed text-muted-foreground">
                            {r.description ||
                              "Dotare omologată USV pentru antrenamente și competiții."}
                          </p>
                        </div>
                        <dl className="tabular col-span-2 flex gap-6 text-[13px] sm:col-span-1 sm:col-start-2 md:col-start-auto md:block md:space-y-1">
                          <div className="flex gap-1.5">
                            <dt className="sr-only">Preț</dt>
                            <dd className="font-semibold">{r.pricePerHour ?? 0} lei / oră</dd>
                          </div>
                          <div className="flex gap-1.5">
                            <dt className="sr-only">Program</dt>
                            <dd className="text-muted-foreground">{hours(r)}</dd>
                          </div>
                        </dl>
                        <span
                          aria-hidden="true"
                          className="hidden h-11 w-11 items-center justify-center rounded-full border border-border transition-[background-color,border-color,color,transform] duration-300 ease-[var(--ease-out)] group-hover:border-ink group-hover:bg-ink group-hover:text-paper sm:row-span-2 sm:flex md:row-span-1"
                        >
                          <ArrowUpRight className="h-[18px] w-[18px] transition-transform duration-300 ease-[var(--ease-out)] group-hover:rotate-45" />
                        </span>
                      </Link>
                    </motion.li>
                  ))}
              {!isLoading && resources.length === 0 && (
                <li className="border-b border-border py-10 text-sm text-muted-foreground">
                  Facilitățile nu au putut fi încărcate acum.{" "}
                  <Link to="/facilitati" className="font-semibold text-ink underline">
                    Deschide pagina facilităților
                  </Link>
                </li>
              )}
            </motion.ul>
          </div>
        </section>

        {/* ────────── 3. CUM FUNCȚIONEAZĂ ────────── */}
        <section className="bg-ink text-paper" aria-labelledby="pasi-titlu">
          <div className="mx-auto max-w-[1240px] px-5 py-20 lg:px-8 lg:py-28">
            <h2
              id="pasi-titlu"
              className="max-w-[18ch] font-display text-[clamp(2rem,4vw,3.25rem)] font-extrabold leading-[1] tracking-[-0.03em]"
            >
              De la cont la teren în trei pași
            </h2>
            <motion.ol
              {...inView}
              variants={group}
              className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8"
            >
              {STEPS.map((s, i) => (
                <motion.li key={s.title} variants={item} className="border-t border-paper/15 pt-6">
                  <span className="tabular font-display text-[15px] font-bold text-[#8cb8ff]">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 font-display text-2xl font-bold tracking-[-0.02em]">
                    {s.title}
                  </h3>
                  <p className="mt-3 max-w-[34ch] text-[15px] leading-relaxed text-paper/65">
                    {s.text}
                  </p>
                </motion.li>
              ))}
            </motion.ol>
          </div>
        </section>

        {/* ────────── 4. REGULI ────────── */}
        <section aria-labelledby="reguli-titlu">
          <div className="mx-auto grid max-w-[1240px] gap-12 px-5 py-20 lg:grid-cols-12 lg:px-8 lg:py-28">
            <div className="lg:col-span-5">
              <h2
                id="reguli-titlu"
                className="max-w-[14ch] font-display text-[clamp(2rem,4vw,3.25rem)] font-extrabold leading-[1] tracking-[-0.03em]"
              >
                Reguli scurte, acces egal
              </h2>
              <p className="mt-6 max-w-[42ch] text-[15px] leading-relaxed text-muted-foreground">
                Baza sportivă funcționează după câteva reguli simple, ca fiecare membru al
                comunității academice să prindă un interval.
              </p>
              <dl className="mt-10 space-y-3 text-sm">
                <div className="flex justify-between gap-4 border-b border-border pb-3">
                  <dt className="text-muted-foreground">Bazin acoperit</dt>
                  <dd className="font-semibold">6 culoare · 25 m</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-border pb-3">
                  <dt className="text-muted-foreground">Teren de fotbal</dt>
                  <dd className="font-semibold">Gazon sintetic + nocturnă</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-border pb-3">
                  <dt className="text-muted-foreground">Terenuri de tenis</dt>
                  <dd className="font-semibold">Zgură</dd>
                </div>
              </dl>
            </div>

            <motion.dl {...inView} variants={group} className="lg:col-span-6 lg:col-start-7">
              {RULES.map((r) => (
                <motion.div
                  key={r.unit + r.text}
                  variants={item}
                  className="grid grid-cols-[5.5rem_1fr] sm:grid-cols-[7.5rem_1fr] items-baseline gap-x-6 border-t border-border py-6 last:border-b"
                >
                  <dt className="tabular font-display text-[clamp(3rem,6vw,4.5rem)] font-extrabold leading-none tracking-[-0.04em]">
                    {r.value}
                  </dt>
                  <dd className="text-[15px] leading-snug">
                    <span className="font-semibold">{r.unit}</span>{" "}
                    <span className="text-muted-foreground">{r.text}</span>
                  </dd>
                </motion.div>
              ))}
            </motion.dl>
          </div>
        </section>

        {/* ────────── 5. ÎNCHIDERE ────────── */}
        <section
          className="relative isolate overflow-hidden bg-night text-paper"
          aria-labelledby="final-titlu"
        >
          <SportImage
            sport="baschet"
            alt=""
            sizes="100vw"
            className="absolute inset-0 -z-10 h-full w-full object-cover opacity-55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(8_26_56/0.85),rgb(8_26_56/0.35))]"
          />
          <div className="mx-auto flex min-h-[420px] max-w-[1240px] flex-col justify-center px-5 py-20 lg:min-h-[520px] lg:px-8">
            <h2
              id="final-titlu"
              className="max-w-[12ch] text-display text-[clamp(2.5rem,6vw,5rem)]"
            >
              Gata să intri pe teren?
            </h2>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-paper/75">
              Alege baza preferată și rezervă-ți intervalul în câteva clickuri.
            </p>
            <div className="mt-8">
              <Button
                asChild
                size="lg"
                className="group bg-paper text-ink hover:bg-paper/90 w-full sm:w-auto"
              >
                <Link to={bookHref}>
                  Rezervă un interval
                  <ArrowRight className="transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </div>
    </MotionConfig>
  );
}
