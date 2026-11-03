"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ChevronRight, KeyRound, Lock, Mail } from "lucide-react";
import { AuthShowcase } from "@/components/auth/AuthShowcase";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { loginWithPassword, resendCode, verifyCode, type PasswordStep } from "@/lib/api/endpoints/auth";
import { MOCK_CODE } from "@/lib/api/mocks/two-factor";
import { USE_MOCKS } from "@/lib/config";
import { useSession } from "@/lib/auth/session";
import { errorMessage } from "@/lib/hooks";
import { cn } from "@/lib/utils";

type Challenge = Extract<PasswordStep, { kind: "challenge" }>;

export default function LoginPage() {
  const router = useRouter();
  const { status, signIn } = useSession();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (status === "authenticated") router.replace("/");
  }, [status, router]);

  async function onPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const step = await loginWithPassword(String(form.get("email")), String(form.get("password")));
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
      const user = await verifyCode(challenge, code);
      // Next keeps this page's state after navigating away, so reset to the email step for the next sign-in.
      setChallenge(null);
      signIn(user);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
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
            // Distinct keys stop React reusing the password <input> as the code field.
            <form key="password" onSubmit={onPassword} className="space-y-4">
              <IconField id="email" label="Email address" icon={<Mail />} tone="navy">
                <InputGroupInput id="email" name="email" type="email" autoComplete="username" required autoFocus placeholder="you@example.org" />
              </IconField>
              <div>
                <IconField
                  id="password"
                  label="Password"
                  icon={<Lock />}
                  tone="orange"
                  trailing={
                    <InputGroupButton size="sm" onClick={() => setShowPassword((v) => !v)} aria-pressed={showPassword} className="h-8 px-2.5 text-[13px] text-navy hover:text-orange">
                      {showPassword ? "Hide" : "Show"}
                    </InputGroupButton>
                  }
                >
                  <InputGroupInput id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required placeholder="••••••••" />
                </IconField>
                <div className="mt-2 flex justify-end">
                  <HelpPopover trigger="Forgot password?" title="Reset your password" className="text-navy">
                    Ask a Super Admin to send you a reset link from Admin Management. The link works once and expires after an hour.
                  </HelpPopover>
                </div>
              </div>
              {USE_MOCKS && (
                <p className="rounded-control bg-orange-soft px-3 py-2 text-xs leading-relaxed text-orange-dark">
                  Sample data mode. Sign in with any password as akshaya@bridgeofhope.example (Super Admin) or priya@bridgeofhope.example (Admin).
                </p>
              )}
              {error && <p role="alert" className="text-sm text-danger">{error}</p>}
              <SubmitButton busy={busy}>Continue</SubmitButton>
              <p className="pt-1 text-center text-[13px] text-navy">
                Need access?{" "}
                <HelpPopover trigger="Ask your super admin" title="Getting an account" className="text-orange">
                  A Super Admin adds you from Admin Management. You&apos;ll get an email invitation to set your own password.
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
                  Preview mode: the backend doesn&apos;t send codes yet. Enter {MOCK_CODE}.
                </p>
              )}
              {error && <p role="alert" className="text-sm text-danger">{error}</p>}
              <SubmitButton busy={busy}>Verify and sign in</SubmitButton>
              <div className="flex justify-between">
                <Button variant="link" size="sm" className="h-auto px-0 font-normal text-muted-foreground hover:text-navy" onClick={() => { setChallenge(null); setError(null); }}>
                  Back
                </Button>
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto px-0 text-navy hover:text-orange"
                  onClick={() => resendCode(challenge).catch((err) => setError(errorMessage(err)))}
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

/** Label above an input group whose leading addon is a coloured icon tile. */
function IconField({ id, label, icon, tone, trailing, children }: { id: string; label: string; icon: ReactNode; tone: "navy" | "orange"; trailing?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="font-semibold">{label}</Label>
      <InputGroup className="h-12 bg-page/60">
        <InputGroupAddon className="pl-2">
          <span className={cn("flex size-8 items-center justify-center rounded-md text-white [&>svg]:size-4", tone === "navy" ? "bg-navy" : "bg-orange")} aria-hidden>
            {icon}
          </span>
        </InputGroupAddon>
        {children}
        {trailing && <InputGroupAddon align="inline-end">{trailing}</InputGroupAddon>}
      </InputGroup>
    </div>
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

function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <Button
      type="submit"
      variant="navy"
      size="lg"
      disabled={busy}
      className="group mt-1 h-12 w-full rounded-xl bg-linear-to-b from-navy to-navy-dark text-[15px] font-semibold shadow-lg shadow-navy/25 hover:shadow-navy/40 disabled:opacity-70"
    >
      {busy && <Spinner aria-hidden role={undefined} />}
      {children}
      {!busy && <ChevronRight className="transition-transform group-hover:translate-x-0.5" aria-hidden />}
    </Button>
  );
}
