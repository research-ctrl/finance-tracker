import { useEffect, useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useData } from '../state/DataContext';
import { inr, inrCompact, formatDate, STATUS_COLORS } from '../lib/format';
import { effectiveStatus } from '../lib/selectors';
import type { Category, LineItem, Vendor } from '../types';
import { EmptyState, Field, Modal, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { IconPlus } from '../components/icons';
import { LineItemForm, blankLineItem } from '../components/LineItemForm';
import { HistoryModal } from '../components/HistoryModal';
import { PaymentsModal } from '../components/PaymentsModal';

const PRESET_COLORS = ['#6366f1', '#0ea5e9', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];

interface BarDatum { label: string; milestone: string; date: string; principal: number; paid: number; outstanding: number; }

function ChartTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: BarDatum }> }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2 text-xs shadow-md">
      <p className="font-medium text-slate-800">{d.milestone}</p>
      <p className="text-slate-500">{d.date}</p>
      <p className="mt-1 text-slate-600">Principal: {inr(d.principal)}</p>
      <p style={{ color: STATUS_COLORS.Paid }}>Paid: {inr(d.paid)}</p>
      <p style={{ color: STATUS_COLORS.Upcoming }}>Outstanding: {inr(d.outstanding)}</p>
    </div>
  );
}

function NameForm({
  initialName, initialColor, showColor, submitLabel, onSave, onCancel,
}: {
  initialName: string; initialColor?: string; showColor?: boolean; submitLabel: string;
  onSave: (name: string, color?: string) => Promise<void>; onCancel: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState(initialColor ?? PRESET_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setErr('Name is required.'); return; }
    setSaving(true); setErr(null);
    try { await onSave(name.trim(), showColor ? color : undefined); }
    catch (ex) { setErr(ex instanceof Error ? ex.message : String(ex)); setSaving(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Name"><input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} /></Field>
      {showColor && (
        <Field label="Colour">
          <div className="flex flex-wrap gap-2">
            {PRESET_COLORS.map((c) => (
              <button type="button" key={c}
                className={`h-7 w-7 rounded-full ring-2 ${color === c ? 'ring-slate-900' : 'ring-transparent'}`}
                style={{ backgroundColor: c }} onClick={() => setColor(c)} aria-label={c} />
            ))}
          </div>
        </Field>
      )}
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  );
}

export default function Vendors() {
  const {
    categories, vendors, lineItems, loading, selectedProjectId,
    vendorsOf, itemsOf, categoryById, paidOf,
    addCategory, updateCategory, deleteCategory,
    addVendor, updateVendor, deleteVendor,
    addLineItem, updateLineItem, deleteLineItem,
  } = useData();

  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [addingVendorTo, setAddingVendorTo] = useState<Category | null>(null);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [addingItem, setAddingItem] = useState(false);
  const [editingItem, setEditingItem] = useState<LineItem | null>(null);
  const [historyFor, setHistoryFor] = useState<LineItem | null>(null);
  const [payingFor, setPayingFor] = useState<LineItem | null>(null);

  useEffect(() => {
    if (vendors.length === 0) { setSelectedVendorId(null); return; }
    if (!selectedVendorId || !vendors.some((v) => v.id === selectedVendorId)) setSelectedVendorId(vendors[0].id);
  }, [vendors, selectedVendorId]);

  const selectedVendor = vendors.find((v) => v.id === selectedVendorId) ?? null;
  const vendorCategory = selectedVendor ? categoryById(selectedVendor.category_id) : undefined;
  const items = selectedVendor ? itemsOf(selectedVendor.id) : [];

  const { chartData, paidTotal, outstandingTotal, principalTotal } = useMemo(() => {
    let paid = 0, out = 0, principal = 0;
    const data: BarDatum[] = items.map((li) => {
      const p = paidOf(li.id);
      const outstanding = Math.max(0, li.amount_inr - p);
      paid += p; out += outstanding; principal += li.amount_inr;
      return {
        label: `#${li.seq ?? ''}`, milestone: li.milestone ?? '',
        date: formatDate(li.target_date_parsed, li.target_date),
        principal: li.amount_inr, paid: p, outstanding,
      };
    });
    return { chartData: data, paidTotal: paid, outstandingTotal: out, principalTotal: principal };
  }, [items, paidOf]);

  if (loading) return <div className="py-10"><Spinner /></div>;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Vendors"
        subtitle="Browse categories and vendors. Paid is orange, outstanding is teal — record payments to move the bar."
        actions={<button className="btn-secondary" onClick={() => setAddingCategory(true)} disabled={!selectedProjectId}><IconPlus /> Add category</button>}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        {/* Sidebar */}
        <aside className="card h-max p-3 lg:col-span-1">
          {categories.length === 0 && <EmptyState title="No categories yet" hint="Add a category to begin." />}
          <div className="space-y-3">
            {categories.map((c) => {
              const vs = vendorsOf(c.id);
              return (
                <div key={c.id}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color ?? '#64748b' }} />
                      <span className="text-sm font-semibold text-slate-800">{c.name}</span>
                    </div>
                    <div className="flex gap-1">
                      <button className="text-xs text-slate-400 hover:text-slate-700" title="Rename category" onClick={() => setEditingCategory(c)}>✎</button>
                      <button className="text-xs text-slate-400 hover:text-red-600" title="Delete category"
                        onClick={async () => { if (window.confirm(`Delete category "${c.name}" and all its vendors and line items?`)) await deleteCategory(c.id); }}>🗑</button>
                    </div>
                  </div>
                  <ul className="mt-1 space-y-0.5">
                    {vs.map((v) => (
                      <li key={v.id}>
                        <button
                          className={`w-full rounded px-2 py-1 text-left text-sm ${v.id === selectedVendorId ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                          onClick={() => setSelectedVendorId(v.id)}
                        >
                          {v.name}
                        </button>
                      </li>
                    ))}
                    <li>
                      <button className="mt-0.5 w-full rounded px-2 py-1 text-left text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={() => setAddingVendorTo(c)}>
                        + Add vendor
                      </button>
                    </li>
                  </ul>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Detail */}
        <section className="space-y-4 lg:col-span-3">
          {!selectedVendor ? (
            <EmptyState title="Select a vendor" hint="Pick a vendor from the list to see its payments." />
          ) : (
            <>
              <div className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">{vendorCategory?.name}</p>
                    <h2 className="text-lg font-semibold text-slate-900">{selectedVendor.name}</h2>
                  </div>
                  <div className="flex gap-2">
                    <button className="btn-secondary !py-1 text-xs" onClick={() => setEditingVendor(selectedVendor)}>Rename</button>
                    <button className="btn-danger !py-1 text-xs" onClick={async () => { if (window.confirm(`Delete vendor "${selectedVendor.name}" and its line items?`)) await deleteVendor(selectedVendor.id); }}>Delete</button>
                    <button className="btn-primary !py-1 text-xs" onClick={() => setAddingItem(true)}><IconPlus /> Add item</button>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-3">
                  <div className="rounded-lg bg-slate-50 p-2 text-center">
                    <p className="text-xs text-slate-500">Paid</p>
                    <p className="font-semibold tabular-nums" style={{ color: STATUS_COLORS.Paid }}>{inrCompact(paidTotal)}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 text-center">
                    <p className="text-xs text-slate-500">Outstanding</p>
                    <p className="font-semibold tabular-nums" style={{ color: STATUS_COLORS.Upcoming }}>{inrCompact(outstandingTotal)}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 text-center">
                    <p className="text-xs text-slate-500">Principal</p>
                    <p className="font-semibold tabular-nums text-slate-800">{inrCompact(principalTotal)}</p>
                  </div>
                </div>
              </div>

              <div className="card p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-800">Payments by milestone</h3>
                  <div className="flex gap-3 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: STATUS_COLORS.Paid }} />Paid</span>
                    <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: STATUS_COLORS.Upcoming }} />Outstanding</span>
                  </div>
                </div>
                {chartData.some((d) => d.principal > 0) ? (
                  <div style={{ width: '100%', height: 320 }}>
                    <ResponsiveContainer>
                      <BarChart data={chartData} margin={{ left: 8, right: 8, top: 8, bottom: 4 }}>
                        <CartesianGrid vertical={false} stroke="#eef2f6" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={(v) => inrCompact(v)} tick={{ fontSize: 11, fill: '#94a3b8' }} width={64} axisLine={false} tickLine={false} />
                        <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f8fafc' }} />
                        <Bar dataKey="paid" stackId="a" fill={STATUS_COLORS.Paid} maxBarSize={48} />
                        <Bar dataKey="outstanding" stackId="a" fill={STATUS_COLORS.Upcoming} radius={[5, 5, 0, 0]} maxBarSize={48} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyState title="No cash amounts to chart" hint="This vendor's items have no payable amounts yet." />
                )}
              </div>

              <div className="card overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Date / window</th>
                      <th className="px-3 py-2 min-w-[14rem]">Milestone</th>
                      <th className="px-3 py-2 text-right">Principal</th>
                      <th className="px-3 py-2 text-right">Paid</th>
                      <th className="px-3 py-2 text-right">Outstanding</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.length === 0 ? (
                      <tr><td colSpan={8} className="px-3 py-6 text-center text-sm text-slate-400">No line items yet — use “Add item”.</td></tr>
                    ) : items.map((li) => {
                      const p = paidOf(li.id);
                      const outstanding = Math.max(0, li.amount_inr - p);
                      return (
                        <tr key={li.id} className="hover:bg-slate-50/60">
                          <td className="px-3 py-2 text-slate-400">{li.seq}</td>
                          <td className="px-3 py-2 whitespace-nowrap text-slate-600">{formatDate(li.target_date_parsed, li.target_date)}</td>
                          <td className="px-3 py-2 text-slate-700">
                            <div>{li.milestone}</div>
                            {li.notes && <div className="mt-0.5 text-xs text-slate-400">{li.notes}</div>}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-slate-800">{li.amount_inr > 0 ? inr(li.amount_inr) : '—'}</td>
                          <td className="px-3 py-2 text-right tabular-nums" style={{ color: p > 0 ? '#ea580c' : '#94a3b8' }}>{p > 0 ? inr(p) : '—'}</td>
                          <td className="px-3 py-2 text-right font-medium tabular-nums" style={{ color: outstanding > 0 ? '#0d9488' : '#16a34a' }}>{li.amount_inr > 0 ? inr(outstanding) : '—'}</td>
                          <td className="px-3 py-2"><StatusBadge status={effectiveStatus(li, p)} /></td>
                          <td className="px-3 py-2">
                            <div className="flex justify-end gap-1">
                              {li.status === 'Upcoming' && <button className="btn-secondary !px-2 !py-1 text-xs" onClick={() => setPayingFor(li)}>Pay</button>}
                              <button className="btn-secondary !px-2 !py-1 text-xs" onClick={() => setEditingItem(li)}>Edit</button>
                              <button className="btn-secondary !px-2 !py-1 text-xs" onClick={() => setHistoryFor(li)}>History</button>
                              <button className="btn-danger !px-2 !py-1 text-xs" onClick={async () => { if (window.confirm(`Delete "${li.milestone}"?`)) await deleteLineItem(li.id); }}>Del</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Modals */}
      <Modal open={addingCategory} onClose={() => setAddingCategory(false)} title="Add category">
        <NameForm initialName="" showColor submitLabel="Add category" onCancel={() => setAddingCategory(false)}
          onSave={async (name, color) => { await addCategory({ name, color: color ?? null, sort_order: categories.length, project_id: selectedProjectId as string }); setAddingCategory(false); }} />
      </Modal>

      <Modal open={!!editingCategory} onClose={() => setEditingCategory(null)} title="Rename category">
        {editingCategory && (
          <NameForm initialName={editingCategory.name} initialColor={editingCategory.color ?? undefined} showColor submitLabel="Save" onCancel={() => setEditingCategory(null)}
            onSave={async (name, color) => { await updateCategory(editingCategory.id, { name, color: color ?? null }); setEditingCategory(null); }} />
        )}
      </Modal>

      <Modal open={!!addingVendorTo} onClose={() => setAddingVendorTo(null)} title={`Add vendor to ${addingVendorTo?.name ?? ''}`}>
        {addingVendorTo && (
          <NameForm initialName="" submitLabel="Add vendor" onCancel={() => setAddingVendorTo(null)}
            onSave={async (name) => { const cat = addingVendorTo; await addVendor({ category_id: cat.id, name, sort_order: vendorsOf(cat.id).length }); setAddingVendorTo(null); }} />
        )}
      </Modal>

      <Modal open={!!editingVendor} onClose={() => setEditingVendor(null)} title="Rename vendor">
        {editingVendor && (
          <NameForm initialName={editingVendor.name} submitLabel="Save" onCancel={() => setEditingVendor(null)}
            onSave={async (name) => { await updateVendor(editingVendor.id, { name }); setEditingVendor(null); }} />
        )}
      </Modal>

      {selectedVendor && (
        <Modal open={addingItem} onClose={() => setAddingItem(false)} title={`Add item — ${selectedVendor.name}`} wide>
          <LineItemForm
            initial={blankLineItem(selectedVendor.id, lineItems.reduce((m, li) => Math.max(m, li.seq ?? 0), 0) + 1)}
            vendors={vendors} categories={categories} submitLabel="Add item"
            onCancel={() => setAddingItem(false)} onSave={async (draft) => { await addLineItem(draft); setAddingItem(false); }} />
        </Modal>
      )}

      <Modal open={!!editingItem} onClose={() => setEditingItem(null)} title="Edit line item" wide>
        {editingItem && (
          <LineItemForm initial={editingItem} vendors={vendors} categories={categories} submitLabel="Save changes"
            onCancel={() => setEditingItem(null)} onSave={async (draft) => { await updateLineItem(editingItem.id, draft); setEditingItem(null); }} />
        )}
      </Modal>

      {historyFor && <HistoryModal open={!!historyFor} onClose={() => setHistoryFor(null)} lineItemId={historyFor.id} title={historyFor.milestone ?? 'line item'} />}
      {payingFor && <PaymentsModal open={!!payingFor} onClose={() => setPayingFor(null)} item={payingFor} />}
    </div>
  );
}
