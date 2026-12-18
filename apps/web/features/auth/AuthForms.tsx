"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { doc, getDoc } from "firebase/firestore";
import { Loader2 } from "lucide-react";
import { authErrorMessage, useAuth } from "./AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { firebaseClient } from "@/lib/firebase/client";

function safeNext(raw: string | null): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
}

function useRedirectWhenReady() {
  const { status } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  useEffect(() => {
    if (status === "ready") router.replace(next);
  }, [status, router, next]);
  return next;
}

function GoogleButton({ onError }: { onError: (m: string) => void }) {
  const { signInWithGoogle, status } = useAuth();
  const [busy, setBusy] = useState(false);
  const working = busy || status === "bootstrapping";
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="w-full"
      disabled={working}
      onClick={async () => {
        setBusy(true);
        try {
          await signInWithGoogle();
        } catch (e) {
          onError(authErrorMessage(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      {working ? <Loader2 className="animate-spin" /> : <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
        <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 2.9 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-1.7z" />
      </svg>}
      Continue with Google
    </Button>
  );
}

/** Shown when sign-in worked but the account could not be loaded, so the page never sits silently. */
function AccountSetupError() {
  const { status, error, retryBootstrap, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  if (status !== "error") return null;
  return (
    <div role="alert" data-testid="auth-setup-error" className="mb-6 space-y-3 rounded-md border border-signal/40 bg-signal/10 p-4 text-sm">
      <p className="font-semibold text-ink">We couldn&apos;t load your account</p>
      <p className="text-ink-muted">{error ?? "Something went wrong while setting up your profile."}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await retryBootstrap();
            setBusy(false);
          }}
        >
          {busy && <Loader2 className="animate-spin" />} Try again
        </Button>
        <Button size="sm" variant="outline" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>
    </div>
  );
}

function Divider() {
  return (
    <div className="my-6 flex items-center gap-3 text-xs text-ink-faint">
      <span className="h-px flex-1 bg-line" /> or use email <span className="h-px flex-1 bg-line" />
    </div>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-signal/40 bg-signal/10 px-3 py-2 text-sm text-signal">
      {message}
    </p>
  );
}

export function LoginForm() {
  const { signIn, status } = useAuth();
  const next = useRedirectWhenReady();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await signIn(String(fd.get("email")), String(fd.get("password")));
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (status === "unconfigured") return <FormError message="Sign-in is unavailable: Firebase is not configured for this deployment." />;

  return (
    <div>
      <AccountSetupError />
      <GoogleButton onError={setError} />
      <Divider />
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <FormError message={error} />
        <Button type="submit" size="lg" className="w-full" disabled={busy || status === "bootstrapping"}>
          {busy && <Loader2 className="animate-spin" />} Sign in
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-muted">
        New to Uwanja?{" "}
        <Link className="font-semibold text-volt hover:underline" href={`/register${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`}>
          Create an account
        </Link>
      </p>
    </div>
  );
}

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export function RegisterForm() {
  const { register, status } = useAuth();
  const next = useRedirectWhenReady();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function usernameTaken(name: string): Promise<boolean> {
    const fb = firebaseClient();
    if (!fb) return false;
    const snap = await getDoc(doc(fb.db, "usernames", name));
    return snap.exists();
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const username = String(fd.get("username")).trim().toLowerCase();
    const displayName = String(fd.get("displayName")).trim();
    const email = String(fd.get("email")).trim();
    const password = String(fd.get("password"));
    const errs: Record<string, string> = {};
    if (!USERNAME_RE.test(username)) errs.username = "Use 3–20 lowercase letters, numbers or underscores.";
    if (displayName.length < 2 || displayName.length > 32) errs.displayName = "Use 2–32 characters.";
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = "Enter a valid email address.";
    if (password.length < 8) errs.password = "Use at least 8 characters.";
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setError(null);
    try {
      if (await usernameTaken(username)) {
        setFieldErrors({ username: "That username is taken." });
        return;
      }
      await register({ email, password, username, displayName });
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (status === "unconfigured") return <FormError message="Registration is unavailable: Firebase is not configured for this deployment." />;

  const field = (name: string, label: string, props: React.ComponentProps<typeof Input>, hint?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} aria-invalid={Boolean(fieldErrors[name])} aria-describedby={`${name}-msg`} {...props} />
      <p id={`${name}-msg`} className={fieldErrors[name] ? "text-xs text-signal" : "text-xs text-ink-faint"}>
        {fieldErrors[name] ?? hint ?? ""}
      </p>
    </div>
  );

  return (
    <div>
      <AccountSetupError />
      <GoogleButton onError={setError} />
      <Divider />
      <form onSubmit={onSubmit} className="space-y-3" noValidate>
        {field("username", "Username", { autoComplete: "username", required: true, placeholder: "e.g. kamau_drift" }, "Shown on leaderboards. Can't be changed later.")}
        {field("displayName", "Display name", { autoComplete: "nickname", required: true })}
        {field("email", "Email", { type: "email", autoComplete: "email", required: true })}
        {field("password", "Password", { type: "password", autoComplete: "new-password", required: true }, "At least 8 characters.")}
        <FormError message={error} />
        <Button type="submit" size="lg" className="w-full" disabled={busy || status === "bootstrapping"}>
          {(busy || status === "bootstrapping") && <Loader2 className="animate-spin" />} Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-muted">
        Already playing?{" "}
        <Link className="font-semibold text-volt hover:underline" href={`/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`}>
          Sign in
        </Link>
      </p>
    </div>
  );
}
