export const ADMIN_PASSWORD_MIN_LENGTH = 8;
export const ADMIN_PASSWORD_MAX_LENGTH = 128;

// Optional fields must be omitted, not sent as empty strings.
export function passwordPolicyError(password: string, username: string): string | null {
  if (password.length < ADMIN_PASSWORD_MIN_LENGTH || password.length > ADMIN_PASSWORD_MAX_LENGTH) {
    return `New password must be ${ADMIN_PASSWORD_MIN_LENGTH}–${ADMIN_PASSWORD_MAX_LENGTH} characters`;
  }
  if (!password.trim()) return "New password cannot be whitespace only";
  if (password.toLowerCase() === username.toLowerCase()) {
    return "New password cannot be the same as your username";
  }
  return null;
}

export interface AdminIdentity {
  id: string;
  username: string;
}

export interface AdminSessionResponse {
  authenticated: true;
  admin: AdminIdentity;
}
