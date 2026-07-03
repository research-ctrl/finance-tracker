import type { Status, StoredStatus } from '../types';

export const STATUS_COLORS: Record<Status, string> = {
  Paid: '#f97316',        // orange — fully paid
  Partial: '#eab308',     // amber  — partly paid
  Upcoming: '#14b8a6',    // teal   — outstanding / future cash
  Milestone: '#94a3b8',   // slate  — process/approval, no cash
  Commitment: '#a78bfa',  // violet — commitment value, not in cash total
};

export const STATUS_LABEL: Record<Status, string> = {
  Paid: 'Paid',
  Partial: 'Partly paid',
  Upcoming: 'Upcoming',
  Milestone: 'Milestone (no cash)',
  Commitment: 'Commitment only',
};

// Options the user can pick when editing a line item (payment-derived ones excluded).
export const KIND_STATUSES: StoredStatus[] = ['Upcoming', 'Milestone', 'Commitment'];
// Options for filtering the tracker (includes payment-derived statuses).
export const FILTER_STATUSES: Status[] = ['Paid', 'Partial', 'Upcoming', 'Milestone', 'Commitment'];

const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inrFmt2 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function inr(n: number | null | undefined): string {
  return inrFmt.format(Number(n) || 0);
}
export function inrFull(n: number | null | undefined): string {
  return inrFmt2.format(Number(n) || 0);
}
export function inrCompact(n: number | null | undefined): string {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  if (abs >= 1e7) return `₹${(v / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `₹${(v / 1e5).toFixed(2)} L`;
  return inr(v);
}

export function formatDate(iso: string | null, fallback: string | null): string {
  if (iso) {
    const d = new Date(iso + 'T00:00:00');
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  }
  return fallback || '—';
}

export function monthKey(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
