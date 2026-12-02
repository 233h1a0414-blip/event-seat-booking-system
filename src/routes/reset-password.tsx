import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import type { SubmitEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppShell } from "@/features/booking/shell";
import { pageHead } from "@/features/booking/shared";
export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("Reset password", "Securely set a new password for your Seatline account."),
  component: Reset,
});
function Reset() {
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setRecovery(new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery");
  }, []);
  async function submit(e: SubmitEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setMessage(error?.message ?? "Your password has been updated.");
    setBusy(false);
  }
  return (
    <AppShell>
      <div className="auth-page">
        <h1>Set a new password</h1>
        {recovery ? (
          <form
            className="form-grid"
            onSubmit={(e) => {
              void submit(e);
            }}
          >
            <label>
              New password
              <Input
                type="password"
                minLength={8}
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                }}
              />
            </label>
            <Button disabled={busy} type="submit">
              Update password
            </Button>
          </form>
        ) : (
          <p>Open the password reset link from your email to continue.</p>
        )}
        <p role="status">{message}</p>
      </div>
    </AppShell>
  );
}
