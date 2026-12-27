"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { AuthCard, Notice, inputClass, primaryButton, secondaryButton } from "./ui";

type Mode = "signin" | "signup" | "reset";
type EmailStep = { mode: "signup" | "reset"; email: string };
type Message = { tone: "error" | "success"; text: string };
type AuthFailure = { code?: string; status?: number };

const googleNextCookie = "propel_google_next";
const emailStepKey = "propel.auth.email-step";
const passwordHelp = "Use at least 8 characters.";
const textButton = "min-h-10 rounded px-1 text-sm font-semibold text-[#14518f] underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 disabled:opacity-50";
const copy = {
  signin: { title: "Sign in to Propel", subtitle: "Use your Propel account on the website and in the Chrome extension." },
  signup: { title: "Create your Propel account", subtitle: "Use the same account on the website and in the Chrome extension." },
  reset: { title: "Reset your password", subtitle: "Enter the email address you use for Propel." },
};

function callbackUrl(next: string, flow: EmailStep["mode"]) {
  const url = new URL("/auth/callback", window.location.origin);
  url.searchParams.set("next", next);
  url.searchParams.set("flow", flow);
  return url.href;
}

function setGoogleDestination(next: string | null) {
  // Keep the allowlisted Google callback URL fixed. The route validates the in-site destination.
  document.cookie = `${googleNextCookie}=${encodeURIComponent(next ?? "")}; Path=/auth/callback; Max-Age=${next === null ? 0 : 600}; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
}

function authMessage(error: AuthFailure | null, fallback: string) {
  if (error?.status === 429 || error?.code === "over_email_send_rate_limit") return "Too many requests. Wait a minute, then try again.";
  if (error?.code === "invalid_credentials") return "That email and password don’t match. Try again or reset your password.";
  if (error?.code === "user_already_exists" || error?.code === "email_exists") return "An account already uses this email. Sign in or reset your password.";
  if (error?.code === "weak_password") return "Choose a stronger password with at least 8 characters.";
  if (error?.code === "email_address_invalid" || error?.code === "validation_failed") return "Check the email address and try again.";
  return fallback;
}

function callbackMessage(error: string | null): Message | null {
  switch (error) {
    case "confirmation":
      return { tone: "error", text: "This confirmation link may have expired or opened in a different browser. Try signing in. If your email still needs confirmation, you can request a new link." };
    case "reset":
      return { tone: "error", text: "This reset link could not be used. Request a new link and open it in this browser." };
    case "callback":
      return { tone: "error", text: "Sign-in didn’t finish. Please try again." };
    default:
      return null;
  }
}

export default function LoginForm({ next, initialMode, callbackError, fromExtension }: {
  next: string; initialMode: Mode; callbackError: string | null; fromExtension: boolean;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [useCode, setUseCode] = useState(true);
  const [codeSent, setCodeSent] = useState(false);
  const [token, setToken] = useState("");
  const emailCode = mode === "signin" && useCode;
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState<EmailStep | null>(null);
  const [busy, setBusy] = useState<"form" | "google" | "resend" | "continue" | null>(null);
  const [message, setMessage] = useState<Message | null>(() => callbackMessage(callbackError));
  const heading = useRef<HTMLHeadingElement>(null);
  const focusTitle = useRef(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(emailStepKey) ?? "null");
      if (saved?.page !== window.location.href || typeof saved?.email !== "string" ||
          (saved.mode !== "signup" && saved.mode !== "reset")) return;
      focusTitle.current = true;
      setEmail(saved.email);
      setMessage(null);
      setStep({ mode: saved.mode, email: saved.email });
    } catch { /* The email step still works when browser storage is unavailable. */ }
  }, []);

  useEffect(() => {
    if (focusTitle.current) {
      focusTitle.current = false;
      heading.current?.focus();
    }
  }, [mode, step]);

  function changeView(mode: Mode, nextStep: EmailStep | null = null, nextMessage: Message | null = null) {
    focusTitle.current = true;
    setMode(mode);
    setCodeSent(false);
    setToken("");
    setStep(nextStep);
    setPassword("");
    setShowPassword(false);
    setMessage(nextMessage);
    try {
      if (nextStep) sessionStorage.setItem(emailStepKey, JSON.stringify({ ...nextStep, page: window.location.href }));
      else sessionStorage.removeItem(emailStepKey);
    } catch { /* The active view does not depend on storage. */ }
  }

  function destination() {
    return !next.includes("#") && /^#[\w-]+$/.test(window.location.hash) ? next + window.location.hash : next;
  }

  const passwordDestination = fromExtension ? "/account/password?from=extension" : "/account/password";

  async function sendReset(address: string) {
    const { error } = await createClient().auth.resetPasswordForEmail(address, { redirectTo: callbackUrl(passwordDestination, "reset") });
    if (error) throw error;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const address = email.trim();
    setEmail(address);
    setBusy("form");
    setMessage(null);
    try {
      if (emailCode) {
        const auth = createClient().auth;
        if (codeSent) {
          const { error } = await auth.verifyOtp({ email: address, token: token.trim(), type: "email" });
          if (error) throw error;
          window.location.assign(destination());
          return;
        }
        const { error } = await auth.signInWithOtp({ email: address, options: { shouldCreateUser: false } });
        if (error) throw error;
        setCodeSent(true);
      } else if (mode === "reset") {
        await sendReset(address);
        changeView(mode, { mode, email: address });
      } else if (mode === "signup") {
        const { data, error } = await createClient().auth.signUp({
          email: address, password, options: { emailRedirectTo: callbackUrl(destination(), "signup") },
        });
        if (error) throw error;
        if (data.session) { window.location.assign(destination()); return; }
        changeView(mode, { mode, email: address });
      } else {
        const { error } = await createClient().auth.signInWithPassword({ email: address, password });
        if (error?.code === "email_not_confirmed") {
          changeView("signup", { mode: "signup", email: address });
        } else {
          if (error) throw error;
          window.location.assign(destination());
          return;
        }
      }
    } catch (error) {
      const fallback = emailCode ? (codeSent ? "That code is invalid or expired. Check your email or request a new code." : "Couldn’t send a sign-in code. Check your email address or create an account.")
        : mode === "reset" ? "Couldn’t send a reset email. Try again."
        : mode === "signup" ? "Couldn’t create your account. Try again." : "Couldn’t sign you in. Check your connection and try again.";
      setMessage({ tone: "error", text: authMessage(error as AuthFailure, fallback) });
    }
    setBusy(null);
  }

  async function resend() {
    if (!step || busy) return;
    setBusy("resend");
    setMessage(null);
    try {
      if (step.mode === "reset") await sendReset(step.email);
      else {
        const { error } = await createClient().auth.resend({
          type: "signup", email: step.email, options: { emailRedirectTo: callbackUrl(destination(), "signup") },
        });
        if (error) throw error;
      }
      setMessage({ tone: "success", text: "Email requested. Use the most recent link in your inbox." });
    } catch (error) {
      setMessage({ tone: "error", text: authMessage(error as AuthFailure, "Couldn’t send another email. Try again.") });
    } finally {
      setBusy(null);
    }
  }

  async function continueAfterConfirmation() {
    if (busy) return;
    setBusy("continue");
    try {
      // Confirmation may have signed the person in from another tab in this browser.
      const { data } = await createClient().auth.getUser();
      if (data.user) { window.location.assign(destination()); return; }
    } catch { /* The sign-in form can recover if the session check was unavailable. */ }
    changeView("signin");
    setBusy(null);
  }

  async function google() {
    if (busy) return;
    setBusy("google");
    setMessage(null);
    setGoogleDestination(destination());
    try {
      const { error } = await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback` } });
      if (error) throw error;
    } catch {
      setGoogleDestination(null);
      setMessage({ tone: "error", text: "Google sign-in couldn’t start. Please try again." });
      setBusy(null);
    }
  }

  const disabled = busy !== null;

  if (step) {
    const confirming = step.mode === "signup";
    return (
      <AuthCard title="Check your email" titleRef={heading}>
        <div className="space-y-4">
          <div className="space-y-2 rounded-xl border border-iris-700/25 bg-[#eef5ff] p-4 text-[15px] leading-relaxed text-cream">
            <p>{confirming ? "Open the Propel confirmation link sent to" : "If an account exists, we’ll send a password reset link to"}</p>
            <p className="break-words font-bold">{step.email}</p>
            <p className="text-sm text-mist">
              {confirming ? "After confirming, return here to continue." : "Open the link in this browser to choose a new password."}
            </p>
          </div>
          {message && <Notice tone={message.tone}>{message.text}</Notice>}
          {confirming ? (
            <button type="button" className={`${primaryButton} w-full`} onClick={continueAfterConfirmation} disabled={disabled}>
              {busy === "continue" ? "Checking…" : "I’ve confirmed my email"}
            </button>
          ) : (
            <button type="button" className={`${secondaryButton} w-full`} onClick={() => changeView("signin")} disabled={disabled}>
              Back to sign in
            </button>
          )}
          <div className="text-center">
            <p className="text-sm text-mist">Check spam or junk if the email hasn’t arrived.</p>
            <div className="mt-1 flex flex-wrap justify-center gap-x-4">
              <button type="button" className={textButton} onClick={resend} disabled={disabled}>{busy === "resend" ? "Sending…" : "Resend email"}</button>
              <button type="button" className={textButton} onClick={() => changeView(step.mode)} disabled={disabled}>Change email address</button>
            </div>
          </div>
        </div>
      </AuthCard>
    );
  }

  const reset = mode === "reset";
  const signup = mode === "signup";
  return (
    <AuthCard {...copy[mode]} titleRef={heading}>
      <div className="space-y-4">
        {!reset && (
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-iris-400/20 bg-ink/50 p-1" role="group" aria-label="Propel account">
            {(["signin", "signup"] as const).map((value) => (
              <button key={value} type="button" aria-pressed={mode === value} disabled={disabled}
                onClick={() => { if (mode !== value) changeView(value); }}
                className={`min-h-10 rounded-lg px-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-iris-700 ${mode === value ? "bg-ink-700 text-cream shadow" : "text-mist hover:text-cream"}`}>
                {value === "signin" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>
        )}

        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <form onSubmit={submit} className="space-y-3.5">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold text-cream">Email</label>
            <input id="login-email" name="email" className={inputClass} type="email" autoComplete={reset ? "email" : "username"} placeholder="you@example.com"
              required maxLength={320} disabled={disabled || codeSent} value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          {emailCode && codeSent && <label className="block text-sm font-semibold text-cream">
            Enter the code sent to your email
            <input className={inputClass + " mt-2"} name="token" autoComplete="one-time-code" inputMode="numeric" required
              value={token} onChange={e => setToken(e.target.value)} disabled={disabled} />
          </label>}
          {!reset && !emailCode && (
            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold text-cream">Password</label>
              <div className="relative">
                <input id="login-password" name="password" className={`${inputClass} pr-16`} type={showPassword ? "text" : "password"}
                  autoComplete={signup ? "new-password" : "current-password"} aria-describedby={signup ? "login-password-help" : undefined}
                  required minLength={signup ? 8 : undefined} disabled={disabled} value={password} onChange={(event) => setPassword(event.target.value)} />
                <button type="button" className={`${textButton} absolute right-2 top-0.5 px-2`} disabled={disabled}
                  aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {signup ? <p id="login-password-help" className="mt-1.5 text-sm text-mist">{passwordHelp}</p> : (
                <button type="button" onClick={() => changeView("reset")} disabled={disabled} className={textButton}>Forgot password?</button>
              )}
            </div>
          )}
          <button type="submit" className={`${primaryButton} w-full`} disabled={disabled}>
            {emailCode ? (busy === "form" ? "Please wait…" : codeSent ? "Verify code" : "Email me a code") : busy === "form" ? (reset ? "Sending…" : signup ? "Creating account…" : "Signing in…") : reset ? "Send reset link" : signup ? "Create account" : "Sign in"}
          </button>
        </form>

        {mode === "signin" && <div className="flex flex-wrap justify-center gap-2">
          {codeSent && <button type="button" disabled={disabled} className={textButton} onClick={() => changeView("signin")}>Start over</button>}
          <button type="button" disabled={disabled} className={textButton} onClick={() => { setUseCode(!useCode); changeView("signin"); }}>
            {useCode ? "Use a password instead" : "Use an email code instead"}
          </button>
        </div>}
        {reset ? (
          <button type="button" className={`${textButton} w-full`} onClick={() => changeView("signin")} disabled={disabled}>Back to sign in</button>
        ) : !signup ? (
          <>
            <div className="flex items-center gap-3 text-sm text-mist" aria-hidden="true">
              <span className="h-px flex-1 bg-iris-400/20" />or<span className="h-px flex-1 bg-iris-400/20" />
            </div>
            <button type="button" onClick={google} disabled={disabled} className={`${secondaryButton} w-full`}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[18px] w-[18px]">
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
          <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
          <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z" />
        </svg>
              {busy === "google" ? "Opening Google…" : "Continue with Google"}
            </button>
          </>
        ) : null}
      </div>
    </AuthCard>
  );
}
