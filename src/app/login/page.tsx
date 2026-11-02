"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { HeartHandshake, KeyRound, Smartphone } from "lucide-react";
import { Button, Field, Input } from "@/components/ui/primitives";
import { loginWithPassword, resendCode, verifyCode, type PasswordStep } from "@/lib/api/endpoints/auth";
import { MOCK_CODE } from "@/lib/api/mocks/two-factor";
import { USE_MOCKS } from "@/lib/config";
import { useSession } from "@/lib/auth/session";
import { errorMessage } from "@/lib/hooks";

type Challenge = Extract<PasswordStep, { kind: "challenge" }>;

export default function LoginPage() {
  const router = useRouter();
  const { status, signIn } = useSession();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === "authenticated") router.replace("/");
  }, [status, router]);

  async function onPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const step = await loginWithPassword(String(form.get("username")), String(form.get("password")));
      if (step.kind === "done") signIn(step.user);
      else setChallenge(step);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function onCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!challenge) return;
    const code = String(new FormData(e.currentTarget).get("code")).replace(/\s/g, "");
    setBusy(true);
    setError(null);
    try {
      signIn(await verifyCode(challenge, code));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-3 flex size-12 items-center justify-center rounded-xl bg-brand text-white">
            <HeartHandshake className="size-6" />
          </span>
          <h1 className="text-xl font-semibold text-ink">Bridge of Hope Admin</h1>
          <p className="mt-1 text-sm text-muted">
            {challenge ? "Step 2 of 2 · Phone code" : "Step 1 of 2 · Password"}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
          {!challenge ? (
            // Distinct keys stop React reusing the password <input> as the code field.
            <form key="password" onSubmit={onPassword} className="space-y-4">
              <Field label="Username">
                <Input name="username" autoComplete="username" required autoFocus />
              </Field>
              <Field label="Password">
                <Input name="password" type="password" autoComplete="current-password" required />
              </Field>
              {USE_MOCKS && (
                <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs text-accent-dark">
                  Sample data mode: sign in as dev_superadmin (everything) or dev_staff (Staff) with any password.
                </p>
              )}
              {error && <p className="text-sm text-danger">{error}</p>}
              <Button type="submit" loading={busy} className="w-full" icon={<KeyRound className="size-4" />}>
                Continue
              </Button>
            </form>
          ) : (
            <form key="code" onSubmit={onCode} className="space-y-4">
              <p className="flex gap-2 text-sm text-muted">
                <Smartphone className="mt-0.5 size-4 shrink-0 text-brand" />
                We sent a 6-digit code to {challenge.phoneHint}.
              </p>
              <Field label="Code">
                <Input
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9 ]{6,7}"
                  maxLength={7}
                  required
                  autoFocus
                  className="text-center text-lg tracking-[0.4em]"
                />
              </Field>
              {challenge.mocked && (
                <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs text-accent-dark">
                  Preview mode: the backend doesn&apos;t send SMS yet. Enter {MOCK_CODE}.
                </p>
              )}
              {error && <p className="text-sm text-danger">{error}</p>}
              <Button type="submit" loading={busy} className="w-full">Verify and sign in</Button>
              <div className="flex justify-between text-sm">
                <button type="button" className="text-muted hover:text-ink" onClick={() => { setChallenge(null); setError(null); }}>
                  Back
                </button>
                <button
                  type="button"
                  className="text-brand hover:underline"
                  onClick={() => resendCode(challenge).catch((err) => setError(errorMessage(err)))}
                >
                  Resend code
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
