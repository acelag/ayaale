"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useSignInDraft } from "./sign-in-draft";
import Link from "next/link";
import PasswordField from "./password-field";
import SignInIcon from "./sign-in-icon";
import type { Role } from "./session";

const actions = {
  password: "Sign in",
  set: "Save password and sign in",
  register: "Send verification code",
  recover: "Send verification code",
  email: "Email me a sign-in code",
};
const hints = {
  password: "",
  set: "Use at least 15 characters. Try a phrase with several words. Saving signs you out on other devices.",
  register: "Verify your email first, then choose a password.",
  recover: "Forgot your password or never set one? We’ll send a code if your email is registered.",
  email:
    "We’ll send you a one-time code. If you’re new, verifying your email creates your account.",
};

export default function SignInForm({ role, intent }: { role: Role; intent: keyof typeof actions }) {
  const { email, setEmail, remember, setRemember } = useSignInDraft();
  const [pending, setPending] = useState("");
  const hotel = role === "hotel";
  const login = intent === "password";
  const base = "/account?role=" + role;
  const roleField = <input type="hidden" name="role" value={role} />;
  useEffect(() => {
    function reset() {
      setPending("");
    }
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  function submit(event: FormEvent<HTMLFormElement>) {
    if (pending) event.preventDefault();
    else setPending(event.currentTarget.dataset.action!);
  }
  return (
    <>
      {!hotel && login && (
        <form
          className="si-google"
          method="post"
          action="/account/auth"
          data-action="google"
          onSubmit={submit}
        >
          {roleField}
          <input type="hidden" name="provider" value="google" />
          {remember && <input type="hidden" name="remember" value="yes" />}
          <button disabled={!!pending}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.6 12.2c0-.8-.1-1.6-.2-2.2H12v4.2h6a5 5 0 0 1-2.2 3.4v2.8h3.6c2.1-2 3.2-4.8 3.2-8.2Z"
              />
              <path
                fill="#34A853"
                d="M12 23c3 0 5.6-1 7.4-2.6l-3.6-2.8A6.6 6.6 0 0 1 5.7 14H2v2.9A11 11 0 0 0 12 23Z"
              />
              <path fill="#FBBC05" d="M5.7 14a7 7 0 0 1 0-4H2a11 11 0 0 0 0 7Z" />
              <path
                fill="#EA4335"
                d="M12 5.4c1.7 0 3.2.6 4.4 1.7l3.2-3.2A11 11 0 0 0 2 7l3.7 3A6.6 6.6 0 0 1 12 5.4Z"
              />
            </svg>

            {pending === "google" ? "Opening Google…" : "Continue with Google"}
          </button>
          <div className="divider">or sign in with email</div>
        </form>
      )}
      <form
        className="si-form"
        method="post"
        action="/account/auth"
        data-action={intent}
        onSubmit={submit}
      >
        {roleField}
        <input type="hidden" name="provider" value={intent} />
        {hints[intent] && (
          <p className="si-help">
            {hints[intent]}
            {hotel &&
              intent === "register" &&
              " We review your business before publishing your offers."}
          </p>
        )}
        {intent === "set" ? (
          <>
            <PasswordField setup />
            <PasswordField setup confirm />
          </>
        ) : (
          <>
            <label htmlFor="address">{hotel ? "Business email" : "Email address"}</label>
            <div className="si-input">
              <SignInIcon name="email" />
              <input
                id="address"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                name="email"
                autoComplete={login ? "username" : "email"}
                type="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={hotel ? "you@yourbusiness.com" : "you@example.com"}
                maxLength={254}
                required
              />
            </div>
            {login && <PasswordField recovery={base + "&mode=recover"} />}
            <label className="si-remember">
              <input
                type="checkbox"
                name="remember"
                value="yes"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />
              Keep me signed in for {hotel ? 7 : 30} days
            </label>
          </>
        )}
        <button className="email" disabled={!!pending} aria-live="polite">
          {pending === intent
            ? login
              ? "Signing in…"
              : intent === "set"
                ? "Saving…"
                : "Sending code…"
            : actions[intent]}
          {!pending && <SignInIcon name="arrow" />}
        </button>
      </form>
      {login ? (
        <div className="si-actions">
          <Link className="si-code" href={base + "&mode=code"}>
            <SignInIcon name="email" /> Use an email code instead
          </Link>
          <p className="si-note">
            {hotel ? "New partner?" : "New to Ayaale?"}{" "}
            <Link href={base + "&new=1"}>
              {hotel ? "Register your business" : "Create an account"}
            </Link>
          </p>
        </div>
      ) : (
        <Link className="si-return" href={base}>
          ← Back to sign in
        </Link>
      )}
    </>
  );
}
