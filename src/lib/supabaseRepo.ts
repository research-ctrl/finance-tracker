import type {
  Category, CategoryInput, EditLog, LineItem, LineItemInput, Payment, PaymentInput,
  Project, ProjectInput, Report, Vendor, VendorInput,
} from '../types';
import type { AddReportInput, Repo } from './repo';
import { supabase, REPORTS_BUCKET } from './supabase';

function client() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}
function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export class SupabaseRepo implements Repo {
  readonly mode = 'supabase' as const;

  async getProjects(): Promise<Project[]> {
    return unwrap(await client().from('projects').select('*').order('sort_order'));
  }
  async getCategories(): Promise<Category[]> {
    return unwrap(await client().from('categories').select('*').order('sort_order'));
  }
  async getVendors(): Promise<Vendor[]> {
    return unwrap(await client().from('vendors').select('*').order('sort_order'));
  }
  async getLineItems(): Promise<LineItem[]> {
    return unwrap(await client().from('line_items').select('*').order('sort_order', { nullsFirst: false }));
  }
  async getPayments(): Promise<Payment[]> {
    return unwrap(await client().from('payments').select('*').order('paid_on', { nullsFirst: false }));
  }

  async addProject(input: ProjectInput): Promise<Project> {
    return unwrap(await client().from('projects').insert(input).select().single());
  }
  async updateProject(id: string, patch: Partial<ProjectInput>): Promise<void> {
    const { error } = await client().from('projects').update(patch).eq('id', id);
    if (error) throw new Error(error.message);
  }
  async deleteProject(id: string): Promise<void> {
    const { error } = await client().from('projects').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async addCategory(input: CategoryInput): Promise<Category> {
    return unwrap(await client().from('categories').insert(input).select().single());
  }
  async updateCategory(id: string, patch: Partial<CategoryInput>): Promise<void> {
    const { error } = await client().from('categories').update(patch).eq('id', id);
    if (error) throw new Error(error.message);
  }
  async deleteCategory(id: string): Promise<void> {
    const { error } = await client().from('categories').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async addVendor(input: VendorInput): Promise<Vendor> {
    return unwrap(await client().from('vendors').insert(input).select().single());
  }
  async updateVendor(id: string, patch: Partial<VendorInput>): Promise<void> {
    const { error } = await client().from('vendors').update(patch).eq('id', id);
    if (error) throw new Error(error.message);
  }
  async deleteVendor(id: string): Promise<void> {
    const { error } = await client().from('vendors').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async addLineItem(input: LineItemInput): Promise<LineItem> {
    return unwrap(await client().from('line_items').insert(input).select().single());
  }
  async updateLineItem(id: string, patch: Partial<LineItemInput>): Promise<void> {
    const { error } = await client().from('line_items').update(patch).eq('id', id);
    if (error) throw new Error(error.message);
  }
  async deleteLineItem(id: string): Promise<void> {
    const { error } = await client().from('line_items').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async addPayment(input: PaymentInput): Promise<Payment> {
    return unwrap(await client().from('payments').insert(input).select().single());
  }
  async deletePayment(id: string): Promise<void> {
    const { error } = await client().from('payments').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async getLogs(lineItemId?: string): Promise<EditLog[]> {
    let q = client().from('edit_logs').select('*').order('changed_at', { ascending: false }).limit(500);
    if (lineItemId) q = q.eq('line_item_id', lineItemId);
    return unwrap(await q);
  }

  async getReports(): Promise<Report[]> {
    return unwrap(await client().from('reports').select('*').order('created_at', { ascending: false }));
  }
  async addReport(input: AddReportInput): Promise<Report> {
    const c = client();
    let storage_path: string | null = null;
    let url: string | null = null;
    if (input.file) {
      const safe = input.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      storage_path = `${Date.now()}-${safe}`;
      const up = await c.storage.from(REPORTS_BUCKET).upload(storage_path, input.file, {
        contentType: input.file.type || 'text/html', upsert: false,
      });
      if (up.error) throw new Error(up.error.message);
      url = c.storage.from(REPORTS_BUCKET).getPublicUrl(storage_path).data.publicUrl;
    }
    return unwrap(await c.from('reports')
      .insert({ title: input.title, description: input.description, storage_path, url })
      .select().single());
  }
  async deleteReport(id: string): Promise<void> {
    const c = client();
    const row = unwrap(await c.from('reports').select('storage_path').eq('id', id).single()) as { storage_path: string | null };
    if (row?.storage_path) await c.storage.from(REPORTS_BUCKET).remove([row.storage_path]);
    const { error } = await c.from('reports').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }
}
