"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { KeyRound, Mail } from "lucide-react";
import { AuthShowcase } from "@/components/auth/AuthShowcase";
import { IconField, SubmitButton } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { InputGroupInput } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { requestCode, resendCode, verifyCode, type SignInStep } from "@/lib/api/endpoints/auth";
import { MOCK_CODE } from "@/lib/api/mocks/two-factor";
import { MOCK_AUTH } from "@/lib/config";
import { useSession } from "@/lib/auth/session";
import { errorMessage } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const { status, signIn } = useSession();
  const [challenge, setChallenge] = useState<SignInStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (status === "authenticated") router.replace("/");
    // Next keeps this page's state after navigating away, so start from the email step after sign-out.
    if (status === "anonymous") {
      setChallenge(null);
      setBusy(false);
    }
  }, [status, router]);

  const signedIn = status === "authenticated";

  async function onEmail(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      setChallenge(await requestCode(String(form.get("email"))));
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
    setNotice(null);
    try {
      const user = await verifyCode(challenge, code);
      // Stay busy on the code step until the dashboard opens, instead of flashing the email form.
      signIn(user);
      router.replace("/");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    // White behind both columns, so it shows through the left panel's curved corners.
    <main className="grid min-h-dvh bg-card lg:grid-cols-2">
      <AuthShowcase />

      <div className="flex flex-col items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="mb-5 flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Bridge of Hope Foundation" className="h-12 w-auto" />
          </div>

          <div className="mb-7 text-center">
            <h1 className="text-[26px] font-semibold tracking-tight text-navy">{challenge ? "Check your email" : "Welcome back"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {challenge ? `We sent a 6-digit code to ${challenge.emailHint}` : "Sign in to the admin console"}
            </p>
          </div>

          {!challenge ? (
            // Distinct keys stop React reusing the email <input> as the code field.
            <form key="email" onSubmit={onEmail} className="space-y-4">
              <IconField id="email" label="Email address" icon={<Mail />} tone="navy">
                <InputGroupInput id="email" name="email" type="email" autoComplete="username" required autoFocus placeholder="you@example.org" />
              </IconField>
              {MOCK_AUTH && (
                <p className="rounded-control bg-orange-soft px-3 py-2 text-xs leading-relaxed text-orange-dark">
                  Sample data mode. Sign in as rathinamakshaya4@gmail.com (Super Admin) or priya@bridgeofhope.example (Admin).
                </p>
              )}
              {error && <p role="alert" className="text-sm text-danger">{error}</p>}
              <SubmitButton busy={busy}>Email me a code</SubmitButton>
              <p className="pt-1 text-center text-[13px] text-navy">
                Need access?{" "}
                <HelpPopover trigger="Ask your super admin" title="Getting an account" className="text-orange">
                  A Super Admin adds you from Admin Management. Then sign in here with that email address and the code we send you. There&apos;s no password.
                </HelpPopover>
              </p>
            </form>
          ) : (
            <form key="code" onSubmit={onCode} className="space-y-4">
              <IconField id="code" label="Code" icon={<KeyRound />} tone="navy">
                <InputGroupInput
                  id="code"
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9 ]{6,7}"
                  maxLength={7}
                  required
                  autoFocus
                  placeholder="000000"
                  className="text-lg tracking-[0.4em]"
                />
              </IconField>
              {challenge.mocked && (
                <p className="rounded-control bg-orange-soft px-3 py-2 text-xs text-orange-dark">
                  Sample data mode: no email is sent. Enter {MOCK_CODE}.
                </p>
              )}
              {notice && <p role="status" className="text-sm text-success">{notice}</p>}
              {error && <p role="alert" className="text-sm text-danger">{error}</p>}
              <SubmitButton busy={busy || signedIn}>{signedIn ? "Opening dashboard…" : "Verify and sign in"}</SubmitButton>
              <div className="flex justify-between">
                <Button type="button" variant="link" size="sm" className="h-auto px-0 font-normal text-muted-foreground hover:text-navy" onClick={() => { setChallenge(null); setError(null); setNotice(null); }}>
                  Back
                </Button>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto px-0 text-navy hover:text-orange"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    resendCode(challenge)
                      .then(() => setNotice(`We sent a new code to ${challenge.emailHint}.`))
                      .catch((err) => setError(errorMessage(err)));
                  }}
                >
                  Resend code
                </Button>
              </div>
            </form>
          )}

          <p className="mt-8 border-t pt-5 text-center text-xs text-muted-foreground">Protected by a 6-digit email code on every sign-in</p>
        </div>
      </div>
    </main>
  );
}

/** Underlined text that opens a short explanation, for help that has no page of its own. */
function HelpPopover({ trigger, title, className, children }: { trigger: string; title: string; className?: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={cn("rounded-sm text-[13px] font-medium underline underline-offset-2 outline-none hover:no-underline focus-visible:ring-3 focus-visible:ring-ring/50", className)}>
          {trigger}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <PopoverHeader>
          <PopoverTitle className="text-navy">{title}</PopoverTitle>
          <PopoverDescription className="text-[13px] leading-relaxed">{children}</PopoverDescription>
        </PopoverHeader>
      </PopoverContent>
    </Popover>
  );
}
