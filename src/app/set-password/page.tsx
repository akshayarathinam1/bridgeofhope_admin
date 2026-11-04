"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent, type ReactNode } from "react";
import { CircleCheck, Lock, TriangleAlert } from "lucide-react";
import { AuthShowcase } from "@/components/auth/AuthShowcase";
import { IconField, SubmitButton } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { passwordSetupApi } from "@/lib/api/endpoints/auth";
import { errorMessage, fieldErrors } from "@/lib/hooks";

/** Where the emailed invitation and password-reset links land: /set-password?uid=…&token=… */
export default function SetPasswordPage() {
  return (
    <main className="grid min-h-dvh bg-card lg:grid-cols-2">
      <AuthShowcase />
      <div className="flex flex-col items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="mb-5 flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Bridge of Hope Foundation" className="h-12 w-auto" />
          </div>
          <Suspense fallback={<Checking />}>
            <SetPassword />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

function SetPassword() {
  const params = useSearchParams();
  const uid = params.get("uid") ?? "";
  const token = params.get("token") ?? "";
  const [done, setDone] = useState<string | null>(null);
  const check = useQuery({
    queryKey: ["password-setup", uid, token],
    queryFn: () => passwordSetupApi.check(uid, token),
    enabled: !!uid && !!token,
    retry: false,
    staleTime: Infinity,
  });

  if (done) {
    return (
      <Outcome icon={<CircleCheck className="size-6 text-success" />} title="You're all set" body={done}>
        <Button asChild variant="navy" size="lg" className="h-12 w-full rounded-xl text-[15px] font-semibold">
          <Link href="/login">Continue to sign in</Link>
        </Button>
      </Outcome>
    );
  }
  if (!uid || !token || check.isError) {
    return (
      <Outcome
        icon={<TriangleAlert className="size-6 text-orange" />}
        title="This link doesn't work"
        body={`${check.isError ? errorMessage(check.error) : "The link is incomplete."} Ask a Super Admin to send you a new one from Users and roles.`}
      >
        <Button asChild variant="outline" size="lg" className="h-12 w-full rounded-xl">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </Outcome>
    );
  }
  if (!check.data) return <Checking />;

  const invite = check.data.purpose === "invite";
  return (
    <>
      <div className="mb-7 text-center">
        <h1 className="text-[26px] font-semibold tracking-tight text-navy">{invite ? `Welcome, ${check.data.first_name}` : "Choose a new password"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {invite ? "Set a password to finish creating your account for " : "For "}
          <span className="font-medium text-navy">{check.data.email}</span>
        </p>
      </div>
      <PasswordForm uid={uid} token={token} submitLabel={invite ? "Create account" : "Change password"} onDone={setDone} />
    </>
  );
}

function PasswordForm({ uid, token, submitLabel, onDone }: { uid: string; token: string; submitLabel: string; onDone: (message: string) => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    // Same rules as the backend's password validators, checked here first to save a round trip.
    if (password.length < 12) return setError("Use at least 12 characters.");
    if (/^\d+$/.test(password)) return setError("Use letters as well as numbers.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    setError(null);
    try {
      const result = await passwordSetupApi.complete(uid, token, password);
      onDone(result.message);
    } catch (err) {
      setError(fieldErrors(err).new_password ?? errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const toggle = (
    <InputGroupButton size="sm" onClick={() => setShow((v) => !v)} aria-pressed={show} className="h-8 px-2.5 text-[13px] text-navy hover:text-orange">
      {show ? "Hide" : "Show"}
    </InputGroupButton>
  );
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <IconField id="new-password" label="New password" icon={<Lock />} tone="orange" trailing={toggle}>
          <InputGroupInput
            id="new-password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-describedby="password-hint"
          />
        </IconField>
        <p id="password-hint" className="mt-1.5 text-xs text-muted-foreground">At least 12 characters, not only numbers.</p>
      </div>
      <IconField id="confirm-password" label="Confirm password" icon={<Lock />} tone="navy">
        <InputGroupInput id="confirm-password" type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </IconField>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <SubmitButton busy={busy}>{submitLabel}</SubmitButton>
      <p className="pt-1 text-center text-xs text-muted-foreground">This link works once. After this you&apos;ll sign in with your email, this password and an emailed code.</p>
    </form>
  );
}

function Checking() {
  return (
    <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
      <Spinner /> Checking your link…
    </p>
  );
}

function Outcome({ icon, title, body, children }: { icon: ReactNode; title: string; body: string; children: ReactNode }) {
  return (
    <div className="text-center">
      <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-page" aria-hidden>{icon}</span>
      <h1 className="text-[26px] font-semibold tracking-tight text-navy">{title}</h1>
      <p role="status" className="mt-2 mb-7 text-sm leading-relaxed text-muted-foreground">{body}</p>
      {children}
    </div>
  );
}
