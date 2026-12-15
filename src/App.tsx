import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { providerRegistry } from './lib/providers/registry';
import { useAppStore } from './store/useAppStore';
import { Layout } from './components/Layout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { DetailPage } from './pages/DetailPage';
import { WatchPage } from './pages/WatchPage';
import { WatchlistPage } from './pages/WatchlistPage';
import { HistoryPage } from './pages/HistoryPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes metadata default
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ProviderHealthInitializer() {
  const setProviderStatuses = useAppStore((s) => s.setProviderStatuses);

  useEffect(() => {
    let active = true;
    providerRegistry
      .runHealthChecks()
      .then((statuses) => {
        if (active) {
          setProviderStatuses(statuses);
        }
      })
      .catch(() => {
        // Handled silently; fallback rotation still operates
      });
    return () => {
      active = false;
    };
  }, [setProviderStatuses]);

  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ProviderHealthInitializer />
        <Layout>
          <Routes>
            <Route
              path="/"
              element={
                <ErrorBoundary routeName="home">
                  <HomePage />
                </ErrorBoundary>
              }
            />
            <Route
              path="/search"
              element={
                <ErrorBoundary routeName="search">
                  <SearchPage />
                </ErrorBoundary>
              }
            />
            <Route
              path="/anime/:id"
              element={
                <ErrorBoundary routeName="detail">
                  <DetailPage />
                </ErrorBoundary>
              }
            />
            <Route
              path="/watch/:id/:ep"
              element={
                <ErrorBoundary routeName="watch">
                  <WatchPage />
                </ErrorBoundary>
              }
            />
            <Route
              path="/watchlist"
              element={
                <ErrorBoundary routeName="watchlist">
                  <WatchlistPage />
                </ErrorBoundary>
              }
            />
            <Route
              path="/history"
              element={
                <ErrorBoundary routeName="history">
                  <HistoryPage />
                </ErrorBoundary>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
        <Toaster theme="dark" position="bottom-right" richColors />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
