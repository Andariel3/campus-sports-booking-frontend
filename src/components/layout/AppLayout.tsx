import { ReactNode } from "react";
import AppHeader from "./AppHeader";
import AppFooter from "./AppFooter";
import BottomNav from "./BottomNav";
import { PageTransition } from "@/components/motion/PageTransition";
import { useAuth } from "@/features/auth/useAuth";

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground antialiased ">
      <a
        href="#continut"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-paper"
      >
        Sari la conținut
      </a>
      <AppHeader user={user} onLogout={logout} />
      <main id="continut" className="flex-1 pb-16 md:pb-20 has-[.landing]:pb-0">
        <PageTransition>{children}</PageTransition>
      </main>
      <BottomNav />
      <div className="bg-ink pb-[calc(64px+env(safe-area-inset-bottom,0px))] md:pb-0">
        <AppFooter />
      </div>
    </div>
  );
}

export default AppLayout;
