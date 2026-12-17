import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { EmptyState } from '../components/Common/FeedbackStates';
import { StatusBadge } from '../components/Common/StatusBadge';
import { ChartContainer } from '../charts/ChartContainer';

export function ModuleWorkspacePage({
  title,
  subtitle,
  targetPhase,
  description,
  showChartPreview = false,
  theme = 'dark',
}) {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q');

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
        <StatusBadge status="HISTORICAL" label={`Planned: ${targetPhase}`} />
      </div>

      {query && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="metric-meta">
            Search query captured: <strong className="mono">{query}</strong>. Live ticker resolution
            and authorised market-data provider integration will activate in Phase 3 without using
            fabricated prices.
          </div>
        </div>
      )}

      {showChartPreview && (
        <div className="card" style={{ marginBottom: 18 }}>
          <div className="card-header">
            <h2 className="card-title">TradingView Lightweight Charts Canvas (Ready)</h2>
            <StatusBadge status="HISTORICAL" label="Awaiting Phase 3-4 OHLCV Feed" />
          </div>
          <ChartContainer
            theme={theme}
            emptyLabel="Interactive Candlestick, Volume & Indicator Canvas — Ready for Authorised OHLCV Data in Phase 4"
          />
        </div>
      )}

      <EmptyState
        icon={<Layers size={32} />}
        title={`${title} — Foundation Wired`}
        badge={<StatusBadge status="SIMULATED" label={`Implementation Target: ${targetPhase}`} />}
        description={description}
      />
    </div>
  );
}
