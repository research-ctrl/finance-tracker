import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useData } from '../state/DataContext';
import type { Report } from '../types';
import { EmptyState, Spinner } from '../components/ui';

type Device = 'desktop' | 'mobile';

export default function ReportViewer() {
  const { id } = useParams<{ id: string }>();
  const { repo } = useData();
  const [report, setReport] = useState<Report | null | undefined>(undefined); // undefined = loading
  const [device, setDevice] = useState<Device>('desktop');

  useEffect(() => {
    let alive = true;
    repo.getReports()
      .then((list) => { if (alive) setReport(list.find((r) => r.id === id) ?? null); })
      .catch(() => { if (alive) setReport(null); });
    return () => { alive = false; };
  }, [id, repo]);

  if (report === undefined) return <div className="py-10"><Spinner /></div>;

  if (report === null) {
    return (
      <div className="space-y-4">
        <Link to="/reports" className="btn-secondary !py-1 text-xs">← Back to reports</Link>
        <EmptyState title="Report not found" hint="It may have been deleted." />
      </div>
    );
  }

  const frameWidth = device === 'mobile' ? 390 : undefined;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link to="/reports" className="text-xs text-slate-500 hover:text-slate-800">← Back to reports</Link>
          <h1 className="truncate text-xl font-semibold text-slate-900">{report.title}</h1>
          {report.description && <p className="text-sm text-slate-500">{report.description}</p>}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-300 p-0.5">
            <button
              className={`rounded-md px-3 py-1 text-xs font-medium ${device === 'desktop' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
              onClick={() => setDevice('desktop')}
            >
              🖥 Desktop
            </button>
            <button
              className={`rounded-md px-3 py-1 text-xs font-medium ${device === 'mobile' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
              onClick={() => setDevice('mobile')}
            >
              📱 Mobile
            </button>
          </div>
          {report.url && (
            <a href={report.url} target="_blank" rel="noreferrer" className="btn-secondary !py-1 text-xs">Open in new tab</a>
          )}
        </div>
      </div>

      <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-100 p-3">
        <div
          className="overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm"
          style={{ width: frameWidth ?? '100%', maxWidth: '100%' }}
        >
          <iframe
            title={report.title}
            {...(report.url ? { src: report.url } : { srcDoc: report.html ?? '<p>Empty report.</p>' })}
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            className="h-[75vh] w-full border-0 bg-white"
          />
        </div>
      </div>
    </div>
  );
}
