import type { Category, LineItem, Payment, Status, Vendor } from '../types';
import { monthKey } from './format';

export type PaidMap = Map<string, number>;

export function paidByItem(payments: Payment[]): PaidMap {
  const m: PaidMap = new Map();
  for (const p of payments) m.set(p.line_item_id, (m.get(p.line_item_id) ?? 0) + (Number(p.amount) || 0));
  return m;
}

export function outstandingOf(item: LineItem, paid: number): number {
  return Math.max(0, item.amount_inr - paid);
}

/** Effective status: stored Milestone/Commitment kept; payables derived from payments. */
export function effectiveStatus(item: LineItem, paid: number): Status {
  if (item.status === 'Milestone' || item.amount_inr <= 0) return 'Milestone';
  if (item.status === 'Commitment') return 'Commitment';
  if (paid >= item.amount_inr && item.amount_inr > 0) return 'Paid';
  if (paid > 0) return 'Partial';
  return 'Upcoming';
}

export interface ItemWithMeta extends LineItem {
  vendorName: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  paid: number;
  outstanding: number;
  effStatus: Status;
}

export function withMeta(
  items: LineItem[], vendors: Vendor[], categories: Category[], paidMap: PaidMap,
): ItemWithMeta[] {
  const vMap = new Map(vendors.map((v) => [v.id, v]));
  const cMap = new Map(categories.map((c) => [c.id, c]));
  return items.map((li) => {
    const v = vMap.get(li.vendor_id);
    const c = v ? cMap.get(v.category_id) : undefined;
    const paid = paidMap.get(li.id) ?? 0;
    return {
      ...li,
      vendorName: v?.name ?? 'Unknown vendor',
      categoryId: c?.id ?? '',
      categoryName: c?.name ?? 'Uncategorised',
      categoryColor: c?.color ?? '#64748b',
      paid,
      outstanding: outstandingOf(li, paid),
      effStatus: effectiveStatus(li, paid),
    };
  });
}

export interface Totals {
  futureCash: number;   // sum of OUTSTANDING for items included in the cash total
  principal: number;    // sum of principal for included items
  paid: number;         // sum of all payments in scope
  outstandingCount: number;
  paidCount: number;
  partialCount: number;
  commitment: number;
  itemCount: number;
}

export function computeTotals(items: LineItem[], paidMap: PaidMap): Totals {
  let futureCash = 0, principal = 0, paid = 0, commitment = 0;
  let outstandingCount = 0, paidCount = 0, partialCount = 0;
  for (const li of items) {
    const p = paidMap.get(li.id) ?? 0;
    paid += p; // count all recorded payments in scope
    const eff = effectiveStatus(li, p);
    if (li.include_in_total) { principal += li.amount_inr; futureCash += outstandingOf(li, p); }
    if (eff === 'Commitment') commitment += li.amount_inr;
    if (eff === 'Paid') paidCount++;
    if (eff === 'Partial') { partialCount++; outstandingCount++; }
    if (eff === 'Upcoming') outstandingCount++;
  }
  return { futureCash, principal, paid, commitment, outstandingCount, paidCount, partialCount, itemCount: items.length };
}

export interface CategoryAgg {
  id: string; name: string; color: string;
  outstanding: number; paid: number; principal: number;
}

export function aggregateByCategory(items: ItemWithMeta[], categories: Category[]): CategoryAgg[] {
  const map = new Map<string, CategoryAgg>();
  for (const c of categories) map.set(c.id, { id: c.id, name: c.name, color: c.color ?? '#64748b', outstanding: 0, paid: 0, principal: 0 });
  for (const li of items) {
    const agg = map.get(li.categoryId);
    if (!agg) continue;
    agg.principal += li.amount_inr;
    agg.paid += li.paid;
    if (li.include_in_total) agg.outstanding += li.outstanding;
  }
  return [...map.values()].filter((a) => a.principal > 0 || a.paid > 0).sort((a, b) => b.outstanding - a.outstanding);
}

export interface MonthPoint { key: string; amount: number; }
export interface TimelineResult { points: MonthPoint[]; undatedCount: number; undatedAmount: number; }

/** Monthly buckets of OUTSTANDING cash for dated included items; TBC items reported separately. */
export function futureCashTimeline(items: ItemWithMeta[]): TimelineResult {
  const buckets = new Map<string, number>();
  let undatedCount = 0, undatedAmount = 0;
  for (const li of items) {
    if (!li.include_in_total || li.outstanding <= 0) continue;
    const k = monthKey(li.target_date_parsed);
    if (!k) { undatedCount++; undatedAmount += li.outstanding; continue; }
    buckets.set(k, (buckets.get(k) ?? 0) + li.outstanding);
  }
  const points = [...buckets.entries()].map(([key, amount]) => ({ key, amount })).sort((a, b) => (a.key < b.key ? -1 : 1));
  return { points, undatedCount, undatedAmount };
}
