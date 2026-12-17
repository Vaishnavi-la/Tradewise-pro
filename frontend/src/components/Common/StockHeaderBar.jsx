import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, RefreshCw, Search } from 'lucide-react';
import { TIMEFRAME_OPTIONS, useSelectedStock } from '../../hooks/SelectedStockContext';
import { StatusBadge } from './StatusBadge';
import { EmptyState } from './FeedbackStates';

export function StockHeaderBar({
  title,
  subtitle,
  history,
  loading,
  onRefresh,
  extraControls,
}) {
  const { selectedStock, timeframe, setTimeframe } = useSelectedStock();

  if (!selectedStock) {
    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">{title}</h1>
            <p className="page-subtitle">{subtitle}</p>
          </div>
        </div>
        <EmptyState
          icon={<Search size={32} />}
          title="Select a Stock to Begin Analysis"
          description="Search for an NSE, BSE, or global company in Stock Search first so TradeWise Pro can load authorised OHLCV candles and run Java calculations."
        >
          <Link to="/search" className="btn-primary" style={{ textDecoration: 'none' }}>
            Open Stock Search
          </Link>
        </EmptyState>
      </div>
    );
  }

  const supported = history?.supportedTimeframes || [];

  return (
    <>
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="page-title" style={{ marginBottom: 0 }}>
              {title}
            </h1>
            <span className="badge badge-info mono">
              {selectedStock.symbol}
              {selectedStock.exchange ? ` • ${selectedStock.exchange}` : ''}
            </span>
            {history?.dataFreshness && (
              <StatusBadge status={history.dataFreshness} label={`Data: ${history.dataFreshness}`} />
            )}
          </div>
          <p className="page-subtitle" style={{ marginTop: 4 }}>
            {selectedStock.companyName || selectedStock.symbol} — {subtitle}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {onRefresh && (
            <button type="button" className="icon-btn" onClick={onRefresh} disabled={loading}>
              <RefreshCw size={14} /> Refresh
            </button>
          )}
          <Link to="/search" className="icon-btn" style={{ textDecoration: 'none' }}>
            Change Stock
          </Link>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18, padding: '12px 16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Clock size={15} color="var(--text-muted)" />
            {TIMEFRAME_OPTIONS.map((tf) => {
              const unsupported = supported.length > 0 && !supported.includes(tf.value);
              return (
                <button
                  key={tf.value}
                  type="button"
                  disabled={unsupported}
                  className={timeframe === tf.value ? 'btn-primary' : 'icon-btn'}
                  style={unsupported ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                  onClick={() => setTimeframe(tf.value)}
                >
                  {tf.label}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {extraControls}
            {history && (
              <span className="metric-meta mono">
                {history.candleCount} candles • {history.dataSource}
              </span>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
