import { useCallback, useEffect, useState } from 'react';
import { useData } from '../state/DataContext';
import type { EditLog } from '../types';
import { EmptyState, PageHeader, Spinner } from '../components/ui';
import { LogList } from '../components/LogList';

export default function History() {
  const { repo } = useData();
  const [logs, setLogs] = useState<EditLog[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    repo.getLogs()
      .then(setLogs)
      .catch((e) => { setError(e instanceof Error ? e.message : String(e)); setLogs([]); });
  }, [repo]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Edit history"
        subtitle="A record of every create, edit and delete on the financial tracker. This is a log only — it does not change the data."
        actions={<button className="btn-secondary" onClick={load}>Refresh</button>}
      />

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {logs === null ? (
        <div className="py-10"><Spinner /></div>
      ) : logs.length === 0 ? (
        <EmptyState title="No edits yet" hint="Edits, additions and deletions will be listed here." />
      ) : (
        <div className="card p-4">
          <LogList logs={logs} showLabel />
        </div>
      )}
    </div>
  );
}
