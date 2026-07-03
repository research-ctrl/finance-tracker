/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_APP_PASSWORD?: string;
  readonly VITE_REPORTS_BUCKET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
