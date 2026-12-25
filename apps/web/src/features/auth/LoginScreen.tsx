import { Button, Input } from "@memolib6/ui";
import { type FormEvent, useState } from "react";
import { signIn, signUp } from "../../api/auth";

export function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [notice, setNotice] = useState<string | null>(null);
  const creating = mode === "signUp";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (creating) {
        const signedIn = await signUp(email, password);
        if (!signedIn) {
          setNotice("Account created. Check your email for a confirmation link, then sign in.");
          setMode("signIn");
          setBusy(false);
        }
      } else {
        await signIn(email, password);
      }
      // Once signed in, the session listener in App swaps this screen out.
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <form className="login-card" onSubmit={submit}>
        <img className="login-logo" src="/memolib.svg" alt="" />
        <h1>memolib6</h1>
        <label className="login-field" htmlFor="login-email">
          <span>Email</span>
          <Input
            id="login-email"
            type="email"
            name="email"
            autoComplete="username"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="login-field" htmlFor="login-password">
          <span>Password</span>
          <Input
            id="login-password"
            type="password"
            name="password"
            autoComplete={creating ? "new-password" : "current-password"}
            minLength={creating ? 8 : undefined}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error !== null ? (
          <p className="login-error" role="alert">
            {error}
          </p>
        ) : null}
        {notice !== null ? (
          <p className="login-notice" role="status">
            {notice}
          </p>
        ) : null}
        <Button type="submit" variant="primary" disabled={busy}>
          {creating
            ? busy
              ? "Creating account…"
              : "Create account"
            : busy
              ? "Signing in…"
              : "Sign in"}
        </Button>
        <p className="login-switch">
          {creating ? "Already have an account?" : "New here?"}{" "}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setMode(creating ? "signIn" : "signUp");
              setError(null);
              setNotice(null);
            }}
          >
            {creating ? "Sign in" : "Create an account"}
          </button>
        </p>
      </form>
    </main>
  );
}
