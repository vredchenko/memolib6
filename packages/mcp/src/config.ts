/** Where the library is and which account the server acts as. */
export interface Config {
  url: string;
  key: string;
  email: string;
  password: string;
}

const NAMES = {
  url: "MEMOLIB6_URL",
  key: "MEMOLIB6_PUBLISHABLE_KEY",
  email: "MEMOLIB6_EMAIL",
  password: "MEMOLIB6_PASSWORD",
} as const satisfies Record<keyof Config, string>;

/**
 * Reads the configuration from the environment. Only the publishable key is
 * accepted: the server acts as one account, under that account's row
 * policies, and has no use for a key that bypasses them.
 */
export function readConfig(env: Record<string, string | undefined>): Config {
  const missing = Object.values(NAMES).filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Not set: ${missing.join(", ")}. The server needs the Supabase URL, the publishable key, and the email and password of the account it acts as.`,
    );
  }
  return {
    url: env[NAMES.url]!,
    key: env[NAMES.key]!,
    email: env[NAMES.email]!,
    password: env[NAMES.password]!,
  };
}
