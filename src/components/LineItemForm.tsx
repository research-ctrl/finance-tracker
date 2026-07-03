import { useMemo, useState } from 'react';
import type { Category, LineItem, StoredStatus, Vendor } from '../types';
import { Field } from './ui';
import { KIND_STATUSES, STATUS_LABEL } from '../lib/format';

export type LineItemDraft = Omit<LineItem, 'id'>;

const DRAFT_KEYS: (keyof LineItemDraft)[] = [
  'vendor_id', 'seq', 'target_date', 'target_date_parsed', 'milestone', 'trigger_dep',
  'qty_pct', 'base_fx', 'gst_tax', 'amount_inr', 'include_in_total', 'status', 'notes', 'sort_order',
];

/**
 * Keep only real line-item columns. Callers may pass an enriched row
 * (with vendorName/categoryName/etc.) — those derived fields must never be
 * written back to the database.
 */
export function pickDraft(src: LineItemDraft): LineItemDraft {
  const out = {} as LineItemDraft;
  for (const k of DRAFT_KEYS) (out as Record<string, unknown>)[k] = src[k];
  return out;
}

export function blankLineItem(vendorId: string, seq: number): LineItemDraft {
  return {
    vendor_id: vendorId,
    seq,
    target_date: '',
    target_date_parsed: null,
    milestone: '',
    trigger_dep: '',
    qty_pct: '',
    base_fx: '',
    gst_tax: '',
    amount_inr: 0,
    include_in_total: true,
    status: 'Upcoming',
    notes: '',
    sort_order: seq,
  };
}

interface Props {
  initial: LineItemDraft;
  vendors: Vendor[];
  categories: Category[];
  submitLabel: string;
  onSave: (draft: LineItemDraft) => Promise<void>;
  onCancel: () => void;
}

export function LineItemForm({ initial, vendors, categories, submitLabel, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<LineItemDraft>(() => pickDraft(initial));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const catName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const vendorOptions = useMemo(
    () => vendors.slice().sort((a, b) => {
      const ca = catName.get(a.category_id) ?? '';
      const cb = catName.get(b.category_id) ?? '';
      return ca === cb ? a.name.localeCompare(b.name) : ca.localeCompare(cb);
    }),
    [vendors, catName],
  );

  const set = <K extends keyof LineItemDraft>(k: K, v: LineItemDraft[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.milestone?.trim()) { setErr('Milestone / cash item is required.'); return; }
    if (!draft.vendor_id) { setErr('Please choose a vendor.'); return; }
    setSaving(true);
    setErr(null);
    try {
      await onSave({ ...draft, amount_inr: Number(draft.amount_inr) || 0 });
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : String(ex));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Vendor">
          <select className="input" value={draft.vendor_id} onChange={(e) => set('vendor_id', e.target.value)}>
            {vendorOptions.map((v) => (
              <option key={v.id} value={v.id}>
                {catName.get(v.category_id)} — {v.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Type" hint="Paid / Partly paid are set automatically from recorded payments.">
          <select className="input" value={draft.status} onChange={(e) => set('status', e.target.value as StoredStatus)}>
            {KIND_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </Field>
      </div>

      <Field label="Milestone / cash item">
        <input className="input" value={draft.milestone ?? ''} onChange={(e) => set('milestone', e.target.value)} />
      </Field>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Target date / window (text)" hint="e.g. 17-Jul-2026 or “TBC after BV approval”">
          <input className="input" value={draft.target_date ?? ''} onChange={(e) => set('target_date', e.target.value)} />
        </Field>
        <Field label="Exact date (for timeline)" hint="Optional — leave blank if TBC">
          <input
            type="date"
            className="input"
            value={draft.target_date_parsed ?? ''}
            onChange={(e) => set('target_date_parsed', e.target.value || null)}
          />
        </Field>
      </div>

      <Field label="Trigger / dependency">
        <input className="input" value={draft.trigger_dep ?? ''} onChange={(e) => set('trigger_dep', e.target.value)} />
      </Field>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="Qty / %">
          <input className="input" value={draft.qty_pct ?? ''} onChange={(e) => set('qty_pct', e.target.value)} />
        </Field>
        <Field label="Principal (INR)" hint="Total owed; payments draw this down.">
          <input
            type="number" step="0.01" min="0" className="input"
            value={draft.amount_inr}
            onChange={(e) => set('amount_inr', e.target.value === '' ? 0 : Number(e.target.value))}
          />
        </Field>
        <Field label="Include in cash total">
          <div className="flex h-[38px] items-center">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300"
              checked={draft.include_in_total}
              onChange={(e) => set('include_in_total', e.target.checked)}
            />
            <span className="ml-2 text-sm text-slate-600">Count toward future cash</span>
          </div>
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Base / FX assumption">
          <input className="input" value={draft.base_fx ?? ''} onChange={(e) => set('base_fx', e.target.value)} />
        </Field>
        <Field label="GST / tax assumption">
          <input className="input" value={draft.gst_tax ?? ''} onChange={(e) => set('gst_tax', e.target.value)} />
        </Field>
      </div>

      <Field label="Status / notes">
        <textarea
          className="input min-h-[64px]" rows={2}
          value={draft.notes ?? ''} onChange={(e) => set('notes', e.target.value)}
        />
      </Field>

      {err && <p className="text-sm text-red-600">{err}</p>}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  );
}
