import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../state/AuthContext';
import { Login, Setup } from '../pages/AuthScreens';

function FullPage({ children }: { children: ReactNode }) {
  return <div className="flex min-h-full items-center justify-center bg-sidebar text-slate-300">{children}</div>;
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { enabled, loading, session, checkSetup } = useAuth();
  const [setupComplete, setSetupComplete] = useState<boolean | null>(null);

  useEffect(() => {
    if (!enabled || session) return;
    let alive = true;
    setSetupComplete(null);
    checkSetup().then((v) => { if (alive) setSetupComplete(v); }).catch(() => { if (alive) setSetupComplete(true); });
    return () => { alive = false; };
  }, [enabled, session, checkSetup]);

  if (!enabled) return <>{children}</>;                 // local demo mode: no auth
  if (loading) return <FullPage>Loading…</FullPage>;
  if (session) return <>{children}</>;
  if (setupComplete === null) return <FullPage>Loading…</FullPage>;
  return setupComplete ? <Login /> : <Setup />;
}
