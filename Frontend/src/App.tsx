import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from '@/context/AppContext';
import { AppLayout } from '@/components/layout/AppLayout';

const DashboardPage = lazy(() => import('@/pages/Dashboard').then((module) => ({ default: module.DashboardPage })));
const PortfolioPage = lazy(() => import('@/pages/Portfolio').then((module) => ({ default: module.PortfolioPage })));
const TradingHistoryPage = lazy(() => import('@/pages/TradingHistory').then((module) => ({ default: module.TradingHistoryPage })));
const AlgorithmPage = lazy(() => import('@/pages/Algorithm').then((module) => ({ default: module.AlgorithmPage })));
const AiAgentsPage = lazy(() => import('@/pages/AiAgents').then((module) => ({ default: module.AiAgentsPage })));
const WatchlistPage = lazy(() => import('@/pages/Watchlist').then((module) => ({ default: module.WatchlistPage })));
const BackendLogsPage = lazy(() => import('@/pages/BackendLogs').then((module) => ({ default: module.BackendLogsPage })));
const SettingsPage = lazy(() => import('@/pages/Settings').then((module) => ({ default: module.SettingsPage })));

function RouteFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-terminal-600 border-t-accent" />
        Loading terminal view…
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="portfolio" element={<PortfolioPage />} />
              <Route path="trading" element={<TradingHistoryPage />} />
              <Route path="algorithm" element={<AlgorithmPage />} />
              <Route path="ai-agents" element={<AiAgentsPage />} />
              <Route path="watchlist" element={<WatchlistPage />} />
              <Route path="logs" element={<BackendLogsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </AppProvider>
    </BrowserRouter>
  );
}
