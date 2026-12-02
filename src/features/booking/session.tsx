import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode, ReactElement } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
const SessionContext = createContext<{ user: User | null; ready: boolean }>({
  user: null,
  ready: false,
});
export function SessionProvider({ children }: { children: ReactNode }): ReactElement {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const client = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    let alive = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (alive) {
        setUser(data.user);
        setReady(true);
      }
      return null;
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") {
        return;
      }
      setUser(session?.user ?? null);
      setReady(true);
      void router.invalidate();
      if (event === "SIGNED_OUT") {
        client.removeQueries({ queryKey: ["reservations"] });
      } else {
        void client.invalidateQueries();
      }
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [client, router]);
  return <SessionContext.Provider value={{ user, ready }}>{children}</SessionContext.Provider>;
}
export function useSession(): { user: User | null; ready: boolean } {
  return useContext(SessionContext);
}
