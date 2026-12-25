import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { queryClient } from "./query-client";
import { remote } from "./remote";
import { supabase } from "./supabase";

/**
 * The current session: `undefined` while it is being restored from storage,
 * `null` when signed out.
 */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return session;
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

/**
 * Creates an account. Returns true when it is signed in straight away, false
 * when the server wants the email address confirmed first.
 */
export async function signUp(email: string, password: string): Promise<boolean> {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw new Error(error.message);
  return data.session !== null;
}

/** Deletes the signed-in account and its whole library, then signs out. */
export async function deleteAccount(): Promise<void> {
  await remote.deleteAccount();
  // The session's user no longer exists; drop it locally without asking the
  // server, which would refuse.
  await supabase.auth.signOut({ scope: "local" });
  queryClient.clear();
}

export async function signOut(): Promise<void> {
  // This browser only. The default would end the account's sessions
  // everywhere, signing it out of its other devices and tabs as well.
  await supabase.auth.signOut({ scope: "local" });
  // Nothing from this session may be shown to whoever signs in next.
  queryClient.clear();
}
