import type {
  Category, CategoryInput, EditLog, LineItem, LineItemInput, LogAction, Payment, PaymentInput,
  Project, ProjectInput, Report, Vendor, VendorInput,
} from '../types';
import type { AddReportInput, Repo } from './repo';
import { seedProjects, seedCategories, seedVendors, seedLineItems, seedPayments } from './seedData';

// localStorage-backed store used when Supabase is not configured ("demo mode").
const KEYS = {
  projects: 'ft.projects',
  categories: 'ft.categories',
  vendors: 'ft.vendors',
  lineItems: 'ft.lineItems',
  payments: 'ft.payments',
  logs: 'ft.logs',
  reports: 'ft.reports',
  seeded: 'ft.seeded.v2',
} as const;

function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}
function read<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; }
  catch { return fallback; }
}
function write<T>(key: string, value: T): void {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch (e) { console.warn('localStorage write failed', e); }
}
function nowIso(): string { return new Date().toISOString(); }

function ensureSeeded(): void {
  if (localStorage.getItem(KEYS.seeded)) return;
  write(KEYS.projects, seedProjects);
  write(KEYS.categories, seedCategories);
  write(KEYS.vendors, seedVendors);
  write(KEYS.lineItems, seedLineItems);
  write(KEYS.payments, seedPayments);
  write(KEYS.logs, []);
  write(KEYS.reports, read<Report[]>(KEYS.reports, [])); // keep any existing reports
  localStorage.setItem(KEYS.seeded, '1');
}

export class LocalRepo implements Repo {
  readonly mode = 'local' as const;
  constructor() { ensureSeeded(); }

  private pushLog(lineItemId: string, label: string | null, action: LogAction, changes: Record<string, unknown>) {
    const logs = read<EditLog[]>(KEYS.logs, []);
    logs.unshift({ id: uid(), line_item_id: lineItemId, label, action, changes, changed_at: nowIso() });
    write(KEYS.logs, logs);
  }

  async getProjects(): Promise<Project[]> {
    return read<Project[]>(KEYS.projects, []).slice().sort((a, b) => a.sort_order - b.sort_order);
  }
  async getCategories(): Promise<Category[]> {
    return read<Category[]>(KEYS.categories, []).slice().sort((a, b) => a.sort_order - b.sort_order);
  }
  async getVendors(): Promise<Vendor[]> {
    return read<Vendor[]>(KEYS.vendors, []).slice().sort((a, b) => a.sort_order - b.sort_order);
  }
  async getLineItems(): Promise<LineItem[]> {
    return read<LineItem[]>(KEYS.lineItems, []).slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }
  async getPayments(): Promise<Payment[]> {
    return read<Payment[]>(KEYS.payments, []).slice();
  }

  async addProject(input: ProjectInput): Promise<Project> {
    const list = read<Project[]>(KEYS.projects, []);
    const p: Project = { id: uid(), ...input };
    list.push(p); write(KEYS.projects, list); return p;
  }
  async updateProject(id: string, patch: Partial<ProjectInput>): Promise<void> {
    write(KEYS.projects, read<Project[]>(KEYS.projects, []).map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }
  async deleteProject(id: string): Promise<void> {
    const cats = read<Category[]>(KEYS.categories, []);
    const catIds = new Set(cats.filter((c) => c.project_id === id).map((c) => c.id));
    const vendors = read<Vendor[]>(KEYS.vendors, []);
    const vendorIds = new Set(vendors.filter((v) => catIds.has(v.category_id)).map((v) => v.id));
    const items = read<LineItem[]>(KEYS.lineItems, []);
    const itemIds = new Set(items.filter((li) => vendorIds.has(li.vendor_id)).map((li) => li.id));
    write(KEYS.projects, read<Project[]>(KEYS.projects, []).filter((p) => p.id !== id));
    write(KEYS.categories, cats.filter((c) => c.project_id !== id));
    write(KEYS.vendors, vendors.filter((v) => !catIds.has(v.category_id)));
    write(KEYS.lineItems, items.filter((li) => !vendorIds.has(li.vendor_id)));
    write(KEYS.payments, read<Payment[]>(KEYS.payments, []).filter((p) => !itemIds.has(p.line_item_id)));
  }

  async addCategory(input: CategoryInput): Promise<Category> {
    const list = read<Category[]>(KEYS.categories, []);
    const c: Category = { id: uid(), ...input };
    list.push(c); write(KEYS.categories, list); return c;
  }
  async updateCategory(id: string, patch: Partial<CategoryInput>): Promise<void> {
    write(KEYS.categories, read<Category[]>(KEYS.categories, []).map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }
  async deleteCategory(id: string): Promise<void> {
    const vendors = read<Vendor[]>(KEYS.vendors, []);
    const vendorIds = new Set(vendors.filter((v) => v.category_id === id).map((v) => v.id));
    write(KEYS.categories, read<Category[]>(KEYS.categories, []).filter((c) => c.id !== id));
    write(KEYS.vendors, vendors.filter((v) => v.category_id !== id));
    this.removeItemsOfVendors(vendorIds);
  }

  async addVendor(input: VendorInput): Promise<Vendor> {
    const list = read<Vendor[]>(KEYS.vendors, []);
    const v: Vendor = { id: uid(), ...input };
    list.push(v); write(KEYS.vendors, list); return v;
  }
  async updateVendor(id: string, patch: Partial<VendorInput>): Promise<void> {
    write(KEYS.vendors, read<Vendor[]>(KEYS.vendors, []).map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }
  async deleteVendor(id: string): Promise<void> {
    write(KEYS.vendors, read<Vendor[]>(KEYS.vendors, []).filter((v) => v.id !== id));
    this.removeItemsOfVendors(new Set([id]));
  }

  private removeItemsOfVendors(vendorIds: Set<string>) {
    const items = read<LineItem[]>(KEYS.lineItems, []);
    const removed = new Set(items.filter((li) => vendorIds.has(li.vendor_id)).map((li) => li.id));
    write(KEYS.lineItems, items.filter((li) => !vendorIds.has(li.vendor_id)));
    write(KEYS.payments, read<Payment[]>(KEYS.payments, []).filter((p) => !removed.has(p.line_item_id)));
  }

  async addLineItem(input: LineItemInput): Promise<LineItem> {
    const items = read<LineItem[]>(KEYS.lineItems, []);
    const item: LineItem = { id: uid(), ...input };
    items.push(item); write(KEYS.lineItems, items);
    this.pushLog(item.id, item.milestone, 'create', item as unknown as Record<string, unknown>);
    return item;
  }
  async updateLineItem(id: string, patch: Partial<LineItemInput>): Promise<void> {
    const items = read<LineItem[]>(KEYS.lineItems, []);
    const changed: Record<string, { old: unknown; new: unknown }> = {};
    let label: string | null = null;
    const next = items.map((li) => {
      if (li.id !== id) return li;
      label = (patch.milestone ?? li.milestone) as string | null;
      const merged = { ...li, ...patch };
      for (const k of Object.keys(patch) as (keyof LineItem)[]) {
        if (li[k] !== merged[k]) changed[k] = { old: li[k], new: merged[k] };
      }
      return merged;
    });
    write(KEYS.lineItems, next);
    if (Object.keys(changed).length > 0) this.pushLog(id, label, 'update', changed);
  }
  async deleteLineItem(id: string): Promise<void> {
    const items = read<LineItem[]>(KEYS.lineItems, []);
    const gone = items.find((li) => li.id === id);
    write(KEYS.lineItems, items.filter((li) => li.id !== id));
    write(KEYS.payments, read<Payment[]>(KEYS.payments, []).filter((p) => p.line_item_id !== id));
    if (gone) this.pushLog(id, gone.milestone, 'delete', gone as unknown as Record<string, unknown>);
  }

  async addPayment(input: PaymentInput): Promise<Payment> {
    const list = read<Payment[]>(KEYS.payments, []);
    const p: Payment = { id: uid(), ...input };
    list.push(p); write(KEYS.payments, list); return p;
  }
  async deletePayment(id: string): Promise<void> {
    write(KEYS.payments, read<Payment[]>(KEYS.payments, []).filter((p) => p.id !== id));
  }

  async getLogs(lineItemId?: string): Promise<EditLog[]> {
    const logs = read<EditLog[]>(KEYS.logs, []);
    const filtered = lineItemId ? logs.filter((l) => l.line_item_id === lineItemId) : logs;
    return filtered.slice().sort((a, b) => (a.changed_at < b.changed_at ? 1 : -1));
  }

  async getReports(): Promise<Report[]> {
    return read<Report[]>(KEYS.reports, []).slice().sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  }
  async addReport(input: AddReportInput): Promise<Report> {
    const reports = read<Report[]>(KEYS.reports, []);
    let html = input.html ?? null;
    if (!html && input.file) html = await input.file.text();
    const report: Report = {
      id: uid(), title: input.title, description: input.description,
      storage_path: null, url: null, html, created_at: nowIso(),
    };
    reports.push(report); write(KEYS.reports, reports); return report;
  }
  async deleteReport(id: string): Promise<void> {
    write(KEYS.reports, read<Report[]>(KEYS.reports, []).filter((r) => r.id !== id));
  }
}
