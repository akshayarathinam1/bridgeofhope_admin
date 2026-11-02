import { ApiError } from "@/lib/api/client";
import type { LoginResponse } from "@/types/api";

/** Dev-only code accepted by the simulated phone check. */
export const MOCK_CODE = "000000";

// Tokens from the password step, held back until the code is entered.
const pending = new Map<string, LoginResponse>();

export const mock2fa = {
  start(login: LoginResponse) {
    const mfaToken = crypto.randomUUID();
    pending.set(mfaToken, login);
    return { mfaToken, phoneHint: "+91 ••••• ••210" };
  },
  verify(mfaToken: string, code: string): LoginResponse {
    const login = pending.get(mfaToken);
    if (!login) throw new ApiError(400, "This sign-in attempt expired. Start again.");
    if (code !== MOCK_CODE) throw new ApiError(400, "That code is not right. Check the SMS and try again.");
    pending.delete(mfaToken);
    return login;
  },
};
