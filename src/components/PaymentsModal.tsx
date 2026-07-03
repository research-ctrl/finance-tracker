import { useState } from 'react';
import type { LineItem } from '../types';
import { useData } from '../state/DataContext';
import { Modal, Field } from './ui';
import { inr, inrFull, formatDate, STATUS_COLORS } from '../lib/format';

export function PaymentsModal({
  open, onClose, item,
}: { open: boolean; onClose: () => void; item: LineItem }) {
  const { paidOf, paymentsOf, addPayment, deletePayment } = useData();
  const paid = paidOf(item.id);
  const outstanding = Math.max(0, item.amount_inr - paid);
  const list = paymentsOf(item.id);

  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt <= 0) { setErr('Enter a payment amount greater than 0.'); return; }
    setBusy(true); setErr(null);
    try {
      await addPayment({ line_item_id: item.id, amount: amt, paid_on: paidOn || null, note: note.trim() || null });
      setAmount(''); setPaidOn(''); setNote('');
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : String(ex));
    } finally {
      setBusy(false);
    }
  };

  const Stat = ({ label, value, color }: { label: string; value: string; color?: string }) => (
    <div className="rounded-lg bg-slate-50 p-3 text-center">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="font-semibold tabular-nums" style={color ? { color } : undefined}>{value}</p>
    </div>
  );

  return (
    <Modal open={open} onClose={onClose} title={`Payments — ${item.milestone ?? 'line item'}`} wide>
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Principal" value={inr(item.amount_inr)} />
        <Stat label="Paid" value={inr(paid)} color={STATUS_COLORS.Paid} />
        <Stat label="Outstanding" value={inr(outstanding)} color={outstanding > 0 ? STATUS_COLORS.Upcoming : '#16a34a'} />
      </div>

      <form onSubmit={add} className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-4 sm:items-end">
        <Field label="Payment amount (INR)">
          <input type="number" step="0.01" min="0" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 200000" />
        </Field>
        <Field label="Paid on">
          <input type="date" className="input" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
        </Field>
        <Field label="Note (optional)">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reference / mode" />
        </Field>
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add payment'}</button>
      </form>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}

      <div className="mt-4">
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Payment history</h4>
        {list.length === 0 ? (
          <p className="text-sm text-slate-500">No payments recorded yet. Add one above and it will be deducted from the principal.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {list.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <div className="min-w-0">
                  <span className="font-medium tabular-nums text-slate-800">{inrFull(p.amount)}</span>
                  <span className="ml-2 text-slate-400">{formatDate(p.paid_on, p.paid_on)}</span>
                  {p.note && <span className="ml-2 truncate text-slate-500">· {p.note}</span>}
                </div>
                <button className="btn-danger !px-2 !py-1 text-xs" onClick={() => deletePayment(p.id)}>Remove</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
