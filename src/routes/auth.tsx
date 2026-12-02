import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { SubmitEvent } from "react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { AppShell } from "@/features/booking/shell";
import { pageHead } from "@/features/booking/shared";
export const Route = createFileRoute("/auth")({
  head: () =>
    pageHead(
      "Your account",
      "Sign in or create a Seatline account to hold seats and manage your bookings.",
    ),
  component: Auth,
});
function Auth() {
  const [signup, setSignup] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  async function submit(e: SubmitEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (forgot) {
        const result = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (result.error !== null) {
          throw result.error;
        }
        setMessage("Check your email for a password reset link.");
      } else if (signup) {
        const result = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name }, emailRedirectTo: window.location.origin },
        });
        if (result.error !== null) {
          throw result.error;
        }
        setMessage("Check your email to confirm your account before signing in.");
      } else {
        const result = await supabase.auth.signInWithPassword({ email, password });
        if (result.error !== null) {
          throw result.error;
        }
        await navigate({ to: "/" });
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to continue. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function social(provider: "google" | "lovable"): Promise<void> {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (result.error !== null && result.error !== undefined) {
      setMessage(result.error.message);
    } else if (result.redirected !== true) {
      await navigate({ to: "/" });
    }
    setBusy(false);
  }
  return (
    <AppShell>
      <div className="auth-page">
        <div className="eyebrow">YOUR NEXT GOOD MEMORY</div>
        <h1>
          {forgot
            ? "Reset your password"
            : signup
              ? "Welcome to Seatline."
              : "Good to see you again."}
        </h1>
        <p>
          {forgot
            ? "We’ll send a secure link to your email."
            : signup
              ? "Your people. Your experiences. Your place."
              : "Sign in and pick up where you left off."}
        </p>
        <form
          className="form-grid"
          onSubmit={(e) => {
            void submit(e);
          }}
        >
          {signup && !forgot && (
            <label>
              Your name
              <Input
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                }}
                required
                maxLength={120}
              />
            </label>
          )}
          <label>
            Email address
            <Input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
              }}
              required
            />
          </label>
          {!forgot && (
            <label>
              Password
              <Input
                type="password"
                autoComplete={signup ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                }}
                required
                minLength={8}
              />
            </label>
          )}
          {message.length > 0 && (
            <p className="form-message" role="status">
              {message}
            </p>
          )}
          <Button type="submit" className="full-button" disabled={busy}>
            {busy
              ? "Please wait…"
              : forgot
                ? "Send reset link"
                : signup
                  ? "Create account"
                  : "Log in"}
          </Button>
        </form>
        {!signup && !forgot && (
          <Button
            variant="link"
            onClick={() => {
              setForgot(true);
              setMessage("");
            }}
          >
            Forgot password?
          </Button>
        )}
        {!forgot && (
          <>
            <div className="auth-divider">or continue with</div>
            <div className="social-buttons">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  void social("google");
                }}
              >
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                Continue with Google
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  void social("lovable");
                }}
              >
                <LovableMark />
                Continue with Lovable
              </Button>
            </div>
          </>
        )}
        <div className="auth-switch">
          <Button
            variant="link"
            onClick={() => {
              if (forgot) {
                setForgot(false);
              } else {
                setSignup(!signup);
              }
              setMessage("");
            }}
          >
            {forgot
              ? "Back to log in"
              : signup
                ? "Already have an account? Log in"
                : "New here? Create an account"}
          </Button>
        </div>
      </div>
    </AppShell>
  );
}
