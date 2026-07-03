import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './state/AuthContext';
import { AuthGate } from './components/AuthGate';
import { DataProvider } from './state/DataContext';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';

// Lazy-load pages so the charting library only loads when needed.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Tracker = lazy(() => import('./pages/Tracker'));
const Vendors = lazy(() => import('./pages/Vendors'));
const Reports = lazy(() => import('./pages/Reports'));
const ReportViewer = lazy(() => import('./pages/ReportViewer'));
const History = lazy(() => import('./pages/History'));

const fallback = <div className="py-10"><Spinner /></div>;
const page = (el: React.ReactNode) => <Suspense fallback={fallback}>{el}</Suspense>;

function Shell() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={page(<Dashboard />)} />
        <Route path="tracker" element={page(<Tracker />)} />
        <Route path="vendors" element={page(<Vendors />)} />
        <Route path="reports" element={page(<Reports />)} />
        <Route path="reports/:id" element={page(<ReportViewer />)} />
        <Route path="history" element={page(<History />)} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AuthGate>
        <DataProvider>
          <Shell />
        </DataProvider>
      </AuthGate>
    </AuthProvider>
  );
}
