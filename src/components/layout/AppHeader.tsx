import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link, useLocation } from "react-router-dom";
import { LogIn, LogOut, Menu, Shield, User, X } from "lucide-react";
import { Logo } from "./Logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { User as ApiUser } from "@/api/types";

export interface HeaderUser {
  id: number;
  email: string;
  fullName: string;
  role: "student" | "profesor" | "administrator";
  isBlocked?: boolean;
}

interface AppHeaderProps {
  user?: ApiUser | HeaderUser | null;
  onLogout?: () => void;
}

export function AppHeader({ user, onLogout }: AppHeaderProps) {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Bara capătă linie fină + blur doar după ce pagina a fost derulată
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Închide meniul mobil la schimbarea rutei
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const isActivePath = (path: string) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  const navItems = [
    { label: "Acasă", path: "/" },
    { label: "Facilități", path: "/facilitati" },
    { label: "Rezervă", path: "/rezerva" },
    ...(user ? [{ label: "Rezervările mele", path: "/rezervarile-mele" }] : []),
    ...(user?.role === "administrator" ? [{ label: "Administrare", path: "/admin" }] : []),
  ];

  const getRoleBadge = () => {
    if (!user) return null;
    if (user.role === "student") {
      return (
        <Badge
          variant="secondary"
          className="bg-primary/8 text-primary-hover hover:bg-primary/8 text-[11px] font-normal"
        >
          Student · max 3 rezervări / lună
        </Badge>
      );
    }
    if (user.role === "profesor") {
      return (
        <Badge
          variant="secondary"
          className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50 text-[11px] font-normal"
        >
          Cadru didactic
        </Badge>
      );
    }
    return (
      <Badge
        variant="secondary"
        className="bg-ink/5 text-ink hover:bg-ink/5 text-[11px] font-normal flex items-center gap-1"
      >
        <Shield className="h-3 w-3" /> Administrator
      </Badge>
    );
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b transition-[background-color,border-color,backdrop-filter] duration-300",
        scrolled || mobileMenuOpen
          ? "border-border bg-background/80 backdrop-blur-xl backdrop-saturate-150"
          : "border-transparent bg-background"
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-5 lg:px-8">
        <div className="flex items-center gap-10">
          <Logo />
          {/* Navigare Desktop */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Navigare principală">
            {navItems.map((item) => {
              const isActive = isActivePath(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative px-3 py-2 text-[14px] font-medium transition-colors duration-150",
                    isActive ? "text-ink" : "text-muted-foreground hover:text-ink"
                  )}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-underline"
                      transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
                      className="absolute inset-x-3 -bottom-[1px] h-[2px] rounded-full bg-primary"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Partea dreaptă - Desktop */}
        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-3">
              <div className="hidden lg:flex flex-col items-end text-right">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">{user.fullName}</span>
                  {getRoleBadge()}
                </div>
                <span className="text-xs text-muted-foreground">{user.email}</span>
              </div>
              <Link
                to="/profil"
                className="press flex h-9 w-9 items-center justify-center rounded-full bg-ink text-xs font-bold text-paper"
                title={user.fullName}
                aria-label="Profilul meu"
              >
                {getInitials(user.fullName)}
              </Link>
              <Button
                variant="ghost"
                size="icon"
                onClick={onLogout}
                title="Deconectare"
                aria-label="Deconectare"
                className="text-muted-foreground hover:text-destructive"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Button asChild variant="ghost" size="sm">
                <Link to="/login" className="flex items-center gap-1.5">
                  <LogIn className="h-4 w-4" />
                  <span>Intră în cont</span>
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/inregistrare">Creează cont</Link>
              </Button>
            </div>
          )}
        </div>

        {/* Buton meniu mobil */}
        <div className="flex md:hidden items-center gap-1">
          {user && (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-xs font-bold text-paper">
              {getInitials(user.fullName)}
            </div>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="press flex h-11 w-11 items-center justify-center rounded-lg text-ink hover:bg-ink/[0.05]"
            aria-label={mobileMenuOpen ? "Închide meniul" : "Deschide meniul"}
            aria-expanded={mobileMenuOpen}
            aria-controls="meniu-mobil"
          >
            {mobileMenuOpen ? (
              <X className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Menu className="h-6 w-6" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Meniu Mobil */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="meniu-mobil"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.14 } }}
            transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
            className="border-t border-border bg-background px-5 pt-3 pb-6 md:hidden"
          >
            {user && (
              <div className="mb-4 border-b border-border pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-xs font-bold text-paper">
                    {getInitials(user.fullName)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{user.fullName}</p>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </div>
                </div>
                <div className="mt-2">{getRoleBadge()}</div>
              </div>
            )}

            <nav className="flex flex-col" aria-label="Navigare mobil">
              {navItems.map((item) => {
                const isActive = isActivePath(item.path);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex min-h-[48px] items-center justify-between border-b border-border/70 font-display text-[22px] font-bold tracking-[-0.02em]",
                      isActive ? "text-ink" : "text-ink/55 hover:text-ink"
                    )}
                  >
                    {item.label}
                    {isActive && <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-5">
              {user ? (
                <Button
                  variant="outline"
                  className="w-full min-h-[44px] justify-start text-destructive hover:bg-destructive/10"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onLogout?.();
                  }}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Deconectare
                </Button>
              ) : (
                <div className="flex flex-col gap-2">
                  <Button asChild className="w-full min-h-[48px]">
                    <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                      <LogIn className="mr-2 h-4 w-4" />
                      Intră în cont
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full min-h-[48px]">
                    <Link to="/inregistrare" onClick={() => setMobileMenuOpen(false)}>
                      <User className="mr-2 h-4 w-4" />
                      Creează cont nou
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export default AppHeader;
