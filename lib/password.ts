export const PASSWORD_PAGE = "/account/password";
export const NEW_PASSWORD_MIN_LENGTH = 8;

export type PasswordMode = "change" | "recovery";

export function getPasswordMode(amr?: readonly (string | { method: string })[]): PasswordMode {
  return amr?.some(entry => (typeof entry === "string" ? entry : entry.method) === "recovery")
    ? "recovery"
    : "change";
}
