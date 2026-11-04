import { api, tokens } from "@/lib/api/client";
import { MOCK_AUTH } from "@/lib/config";
import { mock2fa } from "@/lib/api/mocks/two-factor";
import type { ActionResult, LoginResponse, MfaChallenge, NotificationPrefs, SessionInfo, UserProfile } from "@/types/api";

/** Step 1 result: a code was emailed; finish with verifyCode. */
export interface SignInStep {
  mfaToken: string;
  emailHint: string;
  /** Sample-data sign-in: the code is MOCK_CODE and nothing is emailed. */
  mocked: boolean;
}

/** Email a 6-digit sign-in code. There are no dashboard passwords: the code is the only proof. */
export async function requestCode(email: string): Promise<SignInStep> {
  if (MOCK_AUTH) {
    // The sample backend answers with tokens straight away; hold them until the sample code is entered.
    const login = await api<LoginResponse>("auth/otp/request/", { method: "POST", body: { email: email.trim() }, auth: false });
    return { ...mock2fa.start(login), mocked: true };
  }
  const data = await api<MfaChallenge>("auth/otp/request/", { method: "POST", body: { email: email.trim() }, auth: false });
  return { mfaToken: data.mfa_token, emailHint: data.email_hint, mocked: false };
}

export async function verifyCode(step: SignInStep, code: string): Promise<UserProfile> {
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

export async function resendCode(step: SignInStep): Promise<void> {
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
