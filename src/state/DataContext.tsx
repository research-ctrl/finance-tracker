import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  Category, CategoryInput, LineItem, LineItemInput, Payment, PaymentInput,
  Project, ProjectInput, Vendor, VendorInput,
} from '../types';
import type { Repo } from '../lib/repo';
import { SupabaseRepo } from '../lib/supabaseRepo';
import { LocalRepo } from '../lib/localRepo';
import { hasSupabase } from '../lib/supabase';
import { paidByItem } from '../lib/selectors';
import type { PaidMap } from '../lib/selectors';

const CURRENT_KEY = 'ft.currentProject';

interface DataState {
  repo: Repo;
  mode: 'supabase' | 'local';
  loading: boolean;
  error: string | null;

  projects: Project[];
  selectedProjectId: string | null;
  selectProject: (id: string) => void;

  // scoped to the selected project
  categories: Category[];
  vendors: Vendor[];
  lineItems: LineItem[];
  payments: Payment[];
  paidMap: PaidMap;

  refresh: () => Promise<void>;

  categoryById: (id: string | null | undefined) => Category | undefined;
  vendorById: (id: string | null | undefined) => Vendor | undefined;
  vendorsOf: (categoryId: string) => Vendor[];
  itemsOf: (vendorId: string) => LineItem[];
  paidOf: (lineItemId: string) => number;
  paymentsOf: (lineItemId: string) => Payment[];

  addProject: (input: ProjectInput) => Promise<Project>;
  updateProject: (id: string, patch: Partial<ProjectInput>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;

  addCategory: (input: CategoryInput) => Promise<void>;
  updateCategory: (id: string, patch: Partial<CategoryInput>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;

  addVendor: (input: VendorInput) => Promise<void>;
  updateVendor: (id: string, patch: Partial<VendorInput>) => Promise<void>;
  deleteVendor: (id: string) => Promise<void>;

  addLineItem: (input: LineItemInput) => Promise<void>;
  updateLineItem: (id: string, patch: Partial<LineItemInput>) => Promise<void>;
  deleteLineItem: (id: string) => Promise<void>;

  addPayment: (input: PaymentInput) => Promise<void>;
  deletePayment: (id: string) => Promise<void>;
}

const Ctx = createContext<DataState | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const repoRef = useRef<Repo>(hasSupabase ? new SupabaseRepo() : new LocalRepo());
  const repo = repoRef.current;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allVendors, setAllVendors] = useState<Vendor[]>([]);
  const [allLineItems, setAllLineItems] = useState<LineItem[]>([]);
  const [allPayments, setAllPayments] = useState<Payment[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    () => localStorage.getItem(CURRENT_KEY),
  );

  const refresh = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [p, c, v, li, pay] = await Promise.all([
        repo.getProjects(), repo.getCategories(), repo.getVendors(), repo.getLineItems(), repo.getPayments(),
      ]);
      setProjects(p); setAllCategories(c); setAllVendors(v); setAllLineItems(li); setAllPayments(pay);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => { void refresh(); }, [refresh]);

  // keep a valid project selected
  useEffect(() => {
    if (projects.length === 0) return;
    if (!selectedProjectId || !projects.some((p) => p.id === selectedProjectId)) {
      const id = projects[0].id;
      setSelectedProjectId(id);
      localStorage.setItem(CURRENT_KEY, id);
    }
  }, [projects, selectedProjectId]);

  const selectProject = useCallback((id: string) => {
    setSelectedProjectId(id);
    localStorage.setItem(CURRENT_KEY, id);
  }, []);

  // scope everything to the selected project
  const scoped = useMemo(() => {
    const categories = allCategories.filter((c) => c.project_id === selectedProjectId);
    const catIds = new Set(categories.map((c) => c.id));
    const vendors = allVendors.filter((v) => catIds.has(v.category_id));
    const vendorIds = new Set(vendors.map((v) => v.id));
    const lineItems = allLineItems.filter((li) => vendorIds.has(li.vendor_id));
    const itemIds = new Set(lineItems.map((li) => li.id));
    const payments = allPayments.filter((pay) => itemIds.has(pay.line_item_id));
    return {
      categories: categories.sort((a, b) => a.sort_order - b.sort_order),
      vendors, lineItems, payments, paidMap: paidByItem(payments),
    };
  }, [allCategories, allVendors, allLineItems, allPayments, selectedProjectId]);

  const categoryMap = useMemo(() => new Map(scoped.categories.map((c) => [c.id, c])), [scoped.categories]);
  const vendorMap = useMemo(() => new Map(scoped.vendors.map((v) => [v.id, v])), [scoped.vendors]);
  const paymentsByItem = useMemo(() => {
    const m = new Map<string, Payment[]>();
    for (const p of scoped.payments) { const a = m.get(p.line_item_id) ?? []; a.push(p); m.set(p.line_item_id, a); }
    return m;
  }, [scoped.payments]);

  const value: DataState = {
    repo, mode: repo.mode, loading, error,
    projects, selectedProjectId, selectProject,
    categories: scoped.categories, vendors: scoped.vendors, lineItems: scoped.lineItems,
    payments: scoped.payments, paidMap: scoped.paidMap,
    refresh,
    categoryById: (id) => (id ? categoryMap.get(id) : undefined),
    vendorById: (id) => (id ? vendorMap.get(id) : undefined),
    vendorsOf: (categoryId) => scoped.vendors.filter((v) => v.category_id === categoryId).sort((a, b) => a.sort_order - b.sort_order),
    itemsOf: (vendorId) => scoped.lineItems.filter((li) => li.vendor_id === vendorId).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    paidOf: (id) => scoped.paidMap.get(id) ?? 0,
    paymentsOf: (id) => (paymentsByItem.get(id) ?? []).slice().sort((a, b) => ((a.paid_on ?? '') < (b.paid_on ?? '') ? 1 : -1)),

    addProject: async (input) => { const p = await repo.addProject(input); await refresh(); selectProject(p.id); return p; },
    updateProject: async (id, patch) => { await repo.updateProject(id, patch); await refresh(); },
    deleteProject: async (id) => { await repo.deleteProject(id); await refresh(); },

    addCategory: async (input) => { await repo.addCategory(input); await refresh(); },
    updateCategory: async (id, patch) => { await repo.updateCategory(id, patch); await refresh(); },
    deleteCategory: async (id) => { await repo.deleteCategory(id); await refresh(); },

    addVendor: async (input) => { await repo.addVendor(input); await refresh(); },
    updateVendor: async (id, patch) => { await repo.updateVendor(id, patch); await refresh(); },
    deleteVendor: async (id) => { await repo.deleteVendor(id); await refresh(); },

    addLineItem: async (input) => { await repo.addLineItem(input); await refresh(); },
    updateLineItem: async (id, patch) => { await repo.updateLineItem(id, patch); await refresh(); },
    deleteLineItem: async (id) => { await repo.deleteLineItem(id); await refresh(); },

    addPayment: async (input) => { await repo.addPayment(input); await refresh(); },
    deletePayment: async (id) => { await repo.deletePayment(id); await refresh(); },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useData(): DataState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useData must be used inside <DataProvider>');
  return ctx;
}
