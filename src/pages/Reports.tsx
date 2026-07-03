import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../state/DataContext';
import type { Report } from '../types';
import { EmptyState, Field, Modal, PageHeader, Spinner } from '../components/ui';
import { IconPlus } from '../components/icons';
import { formatDateTime } from '../lib/format';

export default function Reports() {
  const { repo, mode } = useData();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(() => {
    setError(null);
    repo.getReports()
      .then(setReports)
      .catch((e) => { setError(e instanceof Error ? e.message : String(e)); setReports([]); });
  }, [repo]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reports"
        subtitle="Upload HTML documents and view them in-app — no need to open raw HTML files."
        actions={<button className="btn-primary" onClick={() => setUploading(true)}><IconPlus /> Upload report</button>}
      />

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {reports === null ? (
        <div className="py-10"><Spinner /></div>
      ) : reports.length === 0 ? (
        <EmptyState title="No reports yet" hint="Upload an .html file to view it here." />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {reports.map((r) => (
            <div key={r.id} className="card flex flex-col p-4">
              <div className="flex items-start gap-2">
                <span className="text-2xl">📄</span>
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-slate-800">{r.title}</h3>
                  <p className="text-xs text-slate-400">{formatDateTime(r.created_at)}</p>
                </div>
              </div>
              {r.description && <p className="mt-2 line-clamp-3 text-sm text-slate-600">{r.description}</p>}
              <div className="mt-auto flex flex-wrap gap-2 pt-3">
                <Link to={`/reports/${r.id}`} className="btn-primary !py-1 text-xs">View</Link>
                {r.url && (
                  <a href={r.url} target="_blank" rel="noreferrer" className="btn-secondary !py-1 text-xs">Open tab</a>
                )}
                <button
                  className="btn-danger !py-1 text-xs"
                  onClick={async () => {
                    if (!window.confirm(`Delete report "${r.title}"?`)) return;
                    await repo.deleteReport(r.id);
                    load();
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <UploadModal
        open={uploading}
        mode={mode}
        onClose={() => setUploading(false)}
        onDone={() => { setUploading(false); load(); }}
      />
    </div>
  );
}

function UploadModal({
  open, mode, onClose, onDone,
}: { open: boolean; mode: 'supabase' | 'local'; onClose: () => void; onDone: () => void }) {
  const { repo } = useData();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (open) { setTitle(''); setDescription(''); setFile(null); setErr(null); }
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setErr('Title is required.'); return; }
    if (!file) { setErr('Please choose an .html file.'); return; }
    setSaving(true); setErr(null);
    try {
      await repo.addReport({ title: title.trim(), description: description.trim() || null, file });
      onDone();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : String(ex));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Upload report">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Title">
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Description (optional)">
          <textarea className="input min-h-[64px]" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Field label="HTML file" hint={mode === 'local' ? 'Demo mode: the file is stored in this browser only.' : 'Uploaded to Supabase Storage.'}>
          <input
            type="file" accept=".html,.htm,text/html" className="input py-1.5"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </Field>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Uploading…' : 'Upload'}</button>
        </div>
      </form>
    </Modal>
  );
}
