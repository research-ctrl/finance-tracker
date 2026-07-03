// Stored (editable) classification of a line item.
export type StoredStatus = 'Upcoming' | 'Milestone' | 'Commitment';
// Effective status shown to the user (payment-derived values added).
export type Status = StoredStatus | 'Paid' | 'Partial';

export interface Project {
  id: string;
  name: string;
  sort_order: number;
}

export interface Category {
  id: string;
  project_id: string;
  name: string;
  color: string | null;
  sort_order: number;
}

export interface Vendor {
  id: string;
  category_id: string;
  name: string;
  notes?: string | null;
  sort_order: number;
}

export interface LineItem {
  id: string;
  vendor_id: string;
  seq: number | null;
  target_date: string | null;
  target_date_parsed: string | null;
  milestone: string | null;
  trigger_dep: string | null;
  qty_pct: string | null;
  base_fx: string | null;
  gst_tax: string | null;
  amount_inr: number;          // principal / total owed
  include_in_total: boolean;
  status: StoredStatus;
  notes: string | null;
  sort_order: number | null;
}

export interface Payment {
  id: string;
  line_item_id: string;
  amount: number;
  paid_on: string | null;
  note: string | null;
}

export type LogAction = 'create' | 'update' | 'delete';

export interface EditLog {
  id: string;
  line_item_id: string | null;
  label: string | null;
  action: LogAction;
  changes: Record<string, unknown>;
  changed_at: string;
}

export interface Report {
  id: string;
  title: string;
  description: string | null;
  storage_path: string | null;
  url: string | null;
  html?: string | null;
  created_at: string;
}

export type ProjectInput = Omit<Project, 'id'>;
export type CategoryInput = Omit<Category, 'id'>;
export type VendorInput = Omit<Vendor, 'id'>;
export type LineItemInput = Omit<LineItem, 'id'>;
export type PaymentInput = Omit<Payment, 'id'>;
