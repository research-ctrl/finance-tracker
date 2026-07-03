import type { EditLog } from '../types';
import { formatDateTime } from '../lib/format';

const FIELD_LABELS: Record<string, string> = {
  milestone: 'Milestone',
  vendor_id: 'Vendor',
  target_date: 'Target date',
  target_date_parsed: 'Exact date',
  trigger_dep: 'Trigger / dependency',
  qty_pct: 'Qty / %',
  base_fx: 'Base / FX',
  gst_tax: 'GST / tax',
  amount_inr: 'Amount (INR)',
  include_in_total: 'Include in total',
  status: 'Status',
  notes: 'Notes',
  seq: 'Seq',
  sort_order: 'Sort order',
};

function label(field: string): string {
  return FIELD_LABELS[field] ?? field;
}

function display(v: unknown): string {
  if (v === null || v === undefined || v === '') return '(empty)';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  return String(v);
}

function isDiff(v: unknown): v is { old: unknown; new: unknown } {
  return typeof v === 'object' && v !== null && 'old' in v && 'new' in v;
}

const ACTION_STYLE: Record<string, string> = {
  create: 'bg-emerald-100 text-emerald-700',
  delete: 'bg-red-100 text-red-700',
  update: 'bg-blue-100 text-blue-700',
};

export function LogList({ logs, showLabel }: { logs: EditLog[]; showLabel?: boolean }) {
  return (
    <ol className="space-y-3">
      {logs.map((log) => (
        <li key={log.id} className="rounded-lg border border-slate-200 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ACTION_STYLE[log.action] ?? 'bg-slate-100 text-slate-700'}`}>
                {log.action}
              </span>
              {showLabel && log.label && <span className="truncate text-sm font-medium text-slate-700">{log.label}</span>}
            </div>
            <span className="whitespace-nowrap text-xs text-slate-400">{formatDateTime(log.changed_at)}</span>
          </div>

          {log.action === 'update' ? (
            <ul className="mt-2 space-y-1 text-sm">
              {Object.entries(log.changes).map(([field, val]) =>
                isDiff(val) ? (
                  <li key={field} className="flex flex-wrap items-baseline gap-1">
                    <span className="font-medium text-slate-700">{label(field)}:</span>
                    <span className="rounded bg-red-50 px-1 text-red-600 line-through">{display(val.old)}</span>
                    <span className="text-slate-400">→</span>
                    <span className="rounded bg-emerald-50 px-1 text-emerald-700">{display(val.new)}</span>
                  </li>
                ) : null,
              )}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              Row {log.action === 'create' ? 'created' : 'deleted'}
              {!showLabel && log.label ? ` — “${log.label}”` : ''}.
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
