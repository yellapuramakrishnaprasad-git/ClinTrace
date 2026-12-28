import { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { OfflineStatePanel } from './components/EmptyErrorStates';
import { DashboardSkeleton } from './components/Skeletons';
import { StatusBanner } from './components/StatusBanner';
import { fetchSummary, getDemoSummaryFixture } from './services/api';
import type {
  DataSourceMode,
  NavRoute,
  QueryHistoryEntry,
  SummaryResponse,
} from './types/api';
import { DataQualityView } from './views/DataQualityView';
import { OverviewView } from './views/OverviewView';
import { PrivacyDemoView } from './views/PrivacyDemoView';
import { QueryBuilderView } from './views/QueryBuilderView';
import { ResearchExplorerView } from './views/ResearchExplorerView';

export function App() {
  const [activeRoute, setActiveRoute] = useState<NavRoute>('overview');
  const [mode, setMode] = useState<DataSourceMode>('loading');
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [queryHistory, setQueryHistory] = useState<QueryHistoryEntry[]>([]);

  const loadLiveSummary = useCallback(async (signal?: AbortSignal) => {
    setMode('loading');
    setErrorMessage(null);
    try {
      const data = await fetchSummary(signal);
      if (signal?.aborted) return;
      setSummary(data);
      setMode('live');
      setLastUpdated(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    } catch (err) {
      if (signal?.aborted) return;
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to connect to GET /api/summary on http://127.0.0.1:8000.';
      // Never silently fall back to demo fixture when API fails.
      setSummary(null);
      setErrorMessage(message);
      setMode('offline');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadLiveSummary(controller.signal);
    return () => controller.abort();
  }, [loadLiveSummary]);

  const handleEnableDemo = useCallback(() => {
    const fixture = getDemoSummaryFixture();
    setSummary(fixture);
    setErrorMessage(null);
    setMode('demo');
  }, []);

  const handleExitDemo = useCallback(() => {
    setSummary(null);
    setMode('offline');
  }, []);

  const handleRecordHistory = useCallback((entry: QueryHistoryEntry) => {
    setQueryHistory((prev) => [entry, ...prev].slice(0, 25));
  }, []);

  const handleClearHistory = useCallback(() => {
    setQueryHistory([]);
  }, []);

  const isDemo = mode === 'demo';

  const renderSummaryRequiredView = () => {
    if (mode === 'loading') {
      return <DashboardSkeleton />;
    }
    if (!summary || mode === 'offline') {
      return (
        <OfflineStatePanel
          errorDetail={errorMessage}
          onRetry={() => void loadLiveSummary()}
          onLoadDemo={handleEnableDemo}
        />
      );
    }
    if (activeRoute === 'overview') {
      return <OverviewView summary={summary} isDemo={isDemo} onNavigate={setActiveRoute} />;
    }
    if (activeRoute === 'quality') {
      return <DataQualityView summary={summary} isDemo={isDemo} />;
    }
    return <ResearchExplorerView summary={summary} isDemo={isDemo} />;
  };

  return (
    <Layout activeRoute={activeRoute} onSelectRoute={setActiveRoute} mode={mode}>
      <div className="space-y-6">
        <StatusBanner
          mode={mode}
          errorMessage={errorMessage}
          lastUpdated={lastUpdated}
          onRetryLive={() => void loadLiveSummary()}
          onEnableDemo={handleEnableDemo}
          onExitDemo={handleExitDemo}
        />

        {activeRoute === 'query' && (
          <QueryBuilderView
            mode={mode}
            history={queryHistory}
            onRecordHistory={handleRecordHistory}
            onClearHistory={handleClearHistory}
          />
        )}

        {activeRoute === 'privacy' && (
          <PrivacyDemoView onRecordHistory={handleRecordHistory} />
        )}

        {(activeRoute === 'overview' || activeRoute === 'quality' || activeRoute === 'research') &&
          renderSummaryRequiredView()}
      </div>
    </Layout>
  );
}

export default App;
