import { api, tokens } from "@/lib/api/client";
import { USE_MOCKS } from "@/lib/config";
import { mock2fa } from "@/lib/api/mocks/two-factor";
import type { ActionResult, LoginResponse, MfaChallenge, NotificationPrefs, PasswordSetupInfo, SessionInfo, UserProfile } from "@/types/api";

/** Step 1 result: either a 2FA challenge to complete, or (backend without 2FA) a finished login. */
export type PasswordStep =
  | { kind: "challenge"; mfaToken: string; emailHint: string; mocked: boolean }
  | { kind: "done"; user: UserProfile };

export async function loginWithPassword(email: string, password: string): Promise<PasswordStep> {
  const data = await api<LoginResponse | MfaChallenge>("auth/token/", {
    method: "POST",
    body: { email: email.trim(), password },
    auth: false,
  });

  if ("mfa_required" in data) {
    return { kind: "challenge", mfaToken: data.mfa_token, emailHint: data.email_hint, mocked: false };
  }
  if (USE_MOCKS) {
    // Backend issued tokens straight away (no 2FA yet): hold them until the simulated code is entered.
    return { kind: "challenge", ...mock2fa.start(data), mocked: true };
  }
  tokens.set(data.access, data.refresh);
  return { kind: "done", user: data.user };
}

export async function verifyCode(step: Extract<PasswordStep, { kind: "challenge" }>, code: string): Promise<UserProfile> {
  const data = step.mocked
    ? mock2fa.verify(step.mfaToken, code)
    : await api<LoginResponse>("auth/2fa/verify/", {
        method: "POST",
        body: { mfa_token: step.mfaToken, code },
        auth: false,
      });
  tokens.set(data.access, data.refresh);
  return data.user;
}

export async function resendCode(step: Extract<PasswordStep, { kind: "challenge" }>): Promise<void> {
  if (step.mocked) return;
  await api("auth/2fa/resend/", { method: "POST", body: { mfa_token: step.mfaToken }, auth: false });
}

export const fetchMe = () => api<UserProfile>("auth/me/");

export async function logout(): Promise<void> {
  const refresh = tokens.getRefresh();
  try {
    if (refresh) await api("auth/logout/", { method: "POST", body: { refresh } });
  } finally {
    tokens.clear();
  }
}

export const updateProfile = (values: Pick<UserProfile, "first_name" | "last_name" | "email">) =>
  api<UserProfile>("auth/me/", { method: "PATCH", body: values });

export const changePassword = (old_password: string, new_password: string) =>
  api<ActionResult>("auth/change-password/", { method: "PUT", body: { old_password, new_password } });

/** The emailed invitation / reset link (?uid=…&token=…). Tokens go in the body so they stay out of server logs. */
export const passwordSetupApi = {
  check: (uid: string, token: string) =>
    api<PasswordSetupInfo>("auth/password-setup/check/", { method: "POST", body: { uid, token }, auth: false }),
  complete: (uid: string, token: string, new_password: string) =>
    api<ActionResult>("auth/password-setup/", { method: "POST", body: { uid, token, new_password }, auth: false }),
};

export const sessionsApi = {
  list: () => api<SessionInfo[]>("auth/sessions/"),
  revoke: (id: string) => api<ActionResult>(`auth/sessions/${id}/revoke/`, { method: "POST" }),
  revokeOthers: () => api<ActionResult>("auth/sessions/revoke-others/", { method: "POST" }),
};

export const notificationPrefsApi = {
  get: () => api<NotificationPrefs>("auth/notification-preferences/"),
  update: (values: Partial<NotificationPrefs>) =>
    api<NotificationPrefs>("auth/notification-preferences/", { method: "PATCH", body: values }),
};
