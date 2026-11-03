import { ApiError } from "@/lib/api/client";
import type { LoginResponse } from "@/types/api";

/** Dev-only code accepted by the simulated email check. */
export const MOCK_CODE = "000000";

// Tokens from the password step, held back until the code is entered.
const pending = new Map<string, LoginResponse>();

/** "akshaya@bridgeofhope.example" → "a•••@bridgeofhope.example", like the backend's email_hint. */
const maskEmail = (email: string) => {
  const [name, domain] = email.split("@");
  return domain ? `${name.slice(0, 1)}•••@${domain}` : "your email";
};

export const mock2fa = {
  start(login: LoginResponse) {
    const mfaToken = crypto.randomUUID();
    pending.set(mfaToken, login);
    return { mfaToken, emailHint: maskEmail(login.user.email) };
  },
  verify(mfaToken: string, code: string): LoginResponse {
    const login = pending.get(mfaToken);
    if (!login) throw new ApiError(400, "This sign-in attempt expired. Start again.");
    if (code !== MOCK_CODE) throw new ApiError(400, "That code is not right. Check your email and try again.");
    pending.delete(mfaToken);
    return login;
  },
};
