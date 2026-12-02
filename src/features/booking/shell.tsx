import { Link, useRouterState } from "@tanstack/react-router";
import { Ticket, ArrowUpRight, LogOut } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "./session";
export function AppShell({ children }: { children: ReactNode }): ReactElement {
  const { user } = useSession();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="brand">
            <Ticket aria-hidden="true" />
            <span>
              seatline<span className="brand-dot">.</span>
            </span>
          </Link>
          <nav aria-label="Main navigation">
            <Link to="/" className={pathname === "/" ? "nav-link selected" : "nav-link"}>
              Discover
            </Link>
            <Link
              to="/bookings"
              className={pathname === "/bookings" ? "nav-link selected" : "nav-link"}
            >
              My bookings
            </Link>
            <Link
              to="/organiser"
              className={pathname === "/organiser" ? "nav-link selected" : "nav-link"}
            >
              Organiser
            </Link>
          </nav>
          <div className="header-actions">
            {user === null ? (
              <>
                <Button variant="ghost" asChild>
                  <Link to="/auth">Log in</Link>
                </Button>
                <Button asChild>
                  <Link to="/auth">
                    Get started <ArrowUpRight />
                  </Link>
                </Button>
              </>
            ) : (
              <>
                <span className="account-name">{user.user_metadata["name"] ?? "My account"}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Log out"
                  onClick={() => {
                    void supabase.auth.signOut();
                  }}
                >
                  <LogOut />
                </Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="site-footer">
        <Link to="/" className="brand small-brand">
          <Ticket />
          seatline.
        </Link>
        <span>Good experiences. Great company.</span>
        <span>© {new Date().getFullYear()} Seatline</span>
      </footer>
    </div>
  );
}
