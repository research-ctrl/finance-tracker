import { useEffect, useState } from 'react';
import type { EditLog } from '../types';
import { useData } from '../state/DataContext';
import { Modal, Spinner } from './ui';
import { LogList } from './LogList';

export function HistoryModal({
  open, onClose, lineItemId, title,
}: { open: boolean; onClose: () => void; lineItemId: string; title: string }) {
  const { repo } = useData();
  const [logs, setLogs] = useState<EditLog[] | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLogs(null);
    repo.getLogs(lineItemId).then((l) => { if (alive) setLogs(l); }).catch(() => { if (alive) setLogs([]); });
    return () => { alive = false; };
  }, [open, lineItemId, repo]);

  return (
    <Modal open={open} onClose={onClose} title={`History — ${title}`} wide>
      {logs === null ? (
        <Spinner />
      ) : logs.length === 0 ? (
        <p className="text-sm text-slate-500">No edits recorded yet. Changes you make from now on will appear here.</p>
      ) : (
        <LogList logs={logs} />
      )}
    </Modal>
  );
}
