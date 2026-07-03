import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, hasSupabase } from '../lib/supabase';

interface AuthState {
  enabled: boolean;            // true when Supabase auth is active
  loading: boolean;
  session: Session | null;
  email: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  setupAdmin: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  checkSetup: () => Promise<boolean>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(hasSupabase);

  useEffect(() => {
    if (!hasSupabase || !supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!supabase) throw new Error('Authentication is not configured.');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  };

  const setupAdmin = async (email: string, password: string) => {
    if (!supabase) throw new Error('Authentication is not configured.');
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) throw new Error(error.message);
    // Ensure a session even if the project has email confirmation on
    // (the DB trigger auto-confirms the first user, so sign-in succeeds).
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      const { error: e2 } = await supabase.auth.signInWithPassword({ email, password });
      if (e2) throw new Error(e2.message);
    }
  };

  const signOut = async () => { if (supabase) await supabase.auth.signOut(); };

  const checkSetup = async (): Promise<boolean> => {
    if (!supabase) return true;
    const { data, error } = await supabase.rpc('is_setup_complete');
    if (error) throw new Error(error.message);
    return Boolean(data);
  };

  const value: AuthState = {
    enabled: hasSupabase, loading, session, email: session?.user?.email ?? null,
    signIn, setupAdmin, signOut, checkSetup,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used inside <AuthProvider>');
  return c;
}
