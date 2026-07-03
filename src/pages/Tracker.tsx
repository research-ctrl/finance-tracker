import { useMemo, useState } from 'react';
import { useData } from '../state/DataContext';
import { withMeta } from '../lib/selectors';
import type { ItemWithMeta } from '../lib/selectors';
import { inr, formatDate, FILTER_STATUSES } from '../lib/format';
import { EmptyState, Modal, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { IconPlus, IconSearch } from '../components/icons';
import { LineItemForm, blankLineItem } from '../components/LineItemForm';
import { HistoryModal } from '../components/HistoryModal';
import { PaymentsModal } from '../components/PaymentsModal';
import type { LineItem, Status } from '../types';

export default function Tracker() {
  const {
    categories, vendors, lineItems, paidMap, loading,
    addLineItem, updateLineItem, deleteLineItem,
  } = useData();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [vendorFilter, setVendorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | Status>('');

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<LineItem | null>(null);
  const [historyFor, setHistoryFor] = useState<LineItem | null>(null);
  const [payingFor, setPayingFor] = useState<LineItem | null>(null);

  const rows = useMemo(() => {
    let meta = withMeta(lineItems, vendors, categories, paidMap);
    if (catFilter) meta = meta.filter((r) => r.categoryId === catFilter);
    if (vendorFilter) meta = meta.filter((r) => r.vendor_id === vendorFilter);
    if (statusFilter) meta = meta.filter((r) => r.effStatus === statusFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      meta = meta.filter((r) =>
        [r.milestone, r.vendorName, r.categoryName, r.notes, r.trigger_dep, r.target_date]
          .some((f) => (f ?? '').toLowerCase().includes(q)));
    }
    return meta.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
  }, [lineItems, vendors, categories, paidMap, catFilter, vendorFilter, statusFilter, search]);

  const totalOutstanding = useMemo(
    () => rows.reduce((s, r) => (r.include_in_total ? s + r.outstanding : s), 0),
    [rows],
  );

  const vendorOptions = catFilter ? vendors.filter((v) => v.category_id === catFilter) : vendors;
  const nextSeq = useMemo(() => lineItems.reduce((m, li) => Math.max(m, li.seq ?? 0), 0) + 1, [lineItems]);

  const onDelete = async (r: ItemWithMeta) => {
    if (!window.confirm(`Delete "${r.milestone}"? This is logged in the history.`)) return;
    await deleteLineItem(r.id);
  };

  if (loading) return <div className="py-10"><Spinner /></div>;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Financial tracker"
        subtitle="The full sheet — editable. Record payments to draw down each principal; every change is logged."
        actions={<button className="btn-primary" onClick={() => setAdding(true)} disabled={vendors.length === 0}><IconPlus /> Add line item</button>}
      />

      <div className="card grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><IconSearch /></span>
          <input className="input pl-9" placeholder="Search milestone, vendor, notes…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input" value={catFilter} onChange={(e) => { setCatFilter(e.target.value); setVendorFilter(''); }}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="input" value={vendorFilter} onChange={(e) => setVendorFilter(e.target.value)}>
          <option value="">All vendors</option>
          {vendorOptions.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
        <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as '' | Status)}>
          <option value="">All statuses</option>
          {FILTER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No matching line items" hint="Adjust the filters or add a new line item." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Date / window</th>
                <th className="px-3 py-2">Vendor</th>
                <th className="px-3 py-2 min-w-[15rem]">Milestone / cash item</th>
                <th className="px-3 py-2 text-right">Principal</th>
                <th className="px-3 py-2 text-right">Paid</th>
                <th className="px-3 py-2 text-right">Outstanding</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  <td className="px-3 py-2 text-slate-400">{r.seq}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-slate-600">{formatDate(r.target_date_parsed, r.target_date)}</td>
                  <td className="px-3 py-2">
                    <div className="font-medium text-slate-800">{r.vendorName}</div>
                    <div className="text-xs text-slate-400">{r.categoryName}</div>
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    <div>{r.milestone}</div>
                    {r.notes && <div className="mt-0.5 text-xs text-slate-400">{r.notes}</div>}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-800">{r.amount_inr > 0 ? inr(r.amount_inr) : '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums" style={{ color: r.paid > 0 ? '#ea580c' : '#94a3b8' }}>{r.paid > 0 ? inr(r.paid) : '—'}</td>
                  <td className="px-3 py-2 text-right font-medium tabular-nums" style={{ color: r.outstanding > 0 ? '#0d9488' : '#16a34a' }}>{r.amount_inr > 0 ? inr(r.outstanding) : '—'}</td>
                  <td className="px-3 py-2"><StatusBadge status={r.effStatus} /></td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1">
                      {r.status === 'Upcoming' && (
                        <button className="btn-secondary !px-2 !py-1 text-xs" onClick={() => setPayingFor(r)}>Pay</button>
                      )}
                      <button className="btn-secondary !px-2 !py-1 text-xs" onClick={() => setEditing(r)}>Edit</button>
                      <button className="btn-secondary !px-2 !py-1 text-xs" onClick={() => setHistoryFor(r)}>History</button>
                      <button className="btn-danger !px-2 !py-1 text-xs" onClick={() => onDelete(r)}>Del</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50">
              <tr>
                <td colSpan={6} className="px-3 py-2 text-right text-xs font-medium uppercase text-slate-500">Outstanding total (rows in cash total)</td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">{inr(totalOutstanding)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <p className="text-xs text-slate-400">Showing {rows.length} of {lineItems.length} line items.</p>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add line item" wide>
        <LineItemForm
          initial={blankLineItem(vendorFilter || vendors[0]?.id || '', nextSeq)}
          vendors={vendors} categories={categories} submitLabel="Add line item"
          onCancel={() => setAdding(false)}
          onSave={async (draft) => { await addLineItem(draft); setAdding(false); }}
        />
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit line item" wide>
        {editing && (
          <LineItemForm
            initial={editing} vendors={vendors} categories={categories} submitLabel="Save changes"
            onCancel={() => setEditing(null)}
            onSave={async (draft) => { await updateLineItem(editing.id, draft); setEditing(null); }}
          />
        )}
      </Modal>

      {historyFor && (
        <HistoryModal open={!!historyFor} onClose={() => setHistoryFor(null)} lineItemId={historyFor.id} title={historyFor.milestone ?? 'line item'} />
      )}
      {payingFor && (
        <PaymentsModal open={!!payingFor} onClose={() => setPayingFor(null)} item={payingFor} />
      )}
    </div>
  );
}
