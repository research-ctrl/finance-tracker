import type {
  Category, CategoryInput, EditLog, LineItem, LineItemInput, Payment, PaymentInput,
  Project, ProjectInput, Report, Vendor, VendorInput,
} from '../types';

export interface AddReportInput {
  title: string;
  description: string | null;
  file?: File | null;
  html?: string | null;
}

/** Storage-agnostic data access. Implemented by SupabaseRepo and LocalRepo. */
export interface Repo {
  readonly mode: 'supabase' | 'local';

  getProjects(): Promise<Project[]>;
  getCategories(): Promise<Category[]>;
  getVendors(): Promise<Vendor[]>;
  getLineItems(): Promise<LineItem[]>;
  getPayments(): Promise<Payment[]>;

  addProject(input: ProjectInput): Promise<Project>;
  updateProject(id: string, patch: Partial<ProjectInput>): Promise<void>;
  deleteProject(id: string): Promise<void>;

  addCategory(input: CategoryInput): Promise<Category>;
  updateCategory(id: string, patch: Partial<CategoryInput>): Promise<void>;
  deleteCategory(id: string): Promise<void>;

  addVendor(input: VendorInput): Promise<Vendor>;
  updateVendor(id: string, patch: Partial<VendorInput>): Promise<void>;
  deleteVendor(id: string): Promise<void>;

  addLineItem(input: LineItemInput): Promise<LineItem>;
  updateLineItem(id: string, patch: Partial<LineItemInput>): Promise<void>;
  deleteLineItem(id: string): Promise<void>;

  addPayment(input: PaymentInput): Promise<Payment>;
  deletePayment(id: string): Promise<void>;

  getLogs(lineItemId?: string): Promise<EditLog[]>;

  getReports(): Promise<Report[]>;
  addReport(input: AddReportInput): Promise<Report>;
  deleteReport(id: string): Promise<void>;
}
