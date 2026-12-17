import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Activity, Clock, RefreshCw, Search } from 'lucide-react';
import {
  analyzeEma,
  analyzeSma,
  analyzeSupportResistance,
  analyzeVolume,
  fetchStockHistory,
  fetchStockQuote,
} from '../services/api';
import { TIMEFRAME_OPTIONS, useSelectedStock } from '../hooks/SelectedStockContext';
import { StatusBadge } from '../components/Common/StatusBadge';
import { EmptyState, ErrorBanner, LoadingState } from '../components/Common/FeedbackStates';
import { CompleteAnalysisReportPanel } from '../components/Common/CompleteAnalysisReportPanel';
import { CandlestickChart } from '../charts/CandlestickChart';
import { formatCurrency, formatNumber, formatPercent } from '../utils/formatters';

export function LiveAnalysisPage({ theme = 'dark' }) {
  const [searchParams] = useSearchParams();
  const { selectedStock, setSelectedStock, timeframe, setTimeframe } = useSelectedStock();

  const symbol = (searchParams.get('symbol') || selectedStock?.symbol || '').toUpperCase();
  const exchange = (searchParams.get('exchange') || selectedStock?.exchange || '').toUpperCase();

  const [quote, setQuote] = useState(null);
  const [history, setHistory] = useState(null);
  const [emaData, setEmaData] = useState(null);
  const [sma20, setSma20] = useState(null);
  const [sma50, setSma50] = useState(null);
  const [volumeData, setVolumeData] = useState(null);
  const [srData, setSrData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadAnalysis = useCallback(async () => {
    if (!symbol) return;
    setLoading(true);
    setError(null);
    setEmaData(null);
    setSma20(null);
    setSma50(null);
    setVolumeData(null);
    setSrData(null);

    try {
      const [quoteRes, historyRes] = await Promise.all([
        fetchStockQuote(symbol, exchange),
        fetchStockHistory(symbol, timeframe, exchange, 200),
      ]);

      const q = quoteRes.data;
      const h = historyRes.data;
      setQuote(q);
      setHistory(h);

      if (q && (!selectedStock || selectedStock.symbol !== q.symbol)) {
        setSelectedStock({
          symbol: q.symbol,
          companyName: q.companyName,
          exchange: q.exchange,
          currency: q.currency,
          sector: q.sector,
        });
      }

      const candles = h?.candles || [];
      if (candles.length >= 20) {
        const [emaRes, sma20Res, volRes, srRes] = await Promise.allSettled([
          analyzeEma(candles, [20, 50]),
          analyzeSma(candles, 20),
          analyzeVolume(candles, 20, false),
          analyzeSupportResistance(candles, 3),
        ]);

        if (emaRes.status === 'fulfilled') setEmaData(emaRes.value.data);
        if (sma20Res.status === 'fulfilled') setSma20(sma20Res.value.data);
        if (volRes.status === 'fulfilled') setVolumeData(volRes.value.data);
        if (srRes.status === 'fulfilled') setSrData(srRes.value.data);

        if (candles.length >= 50) {
          analyzeSma(candles, 50)
            .then((r) => setSma50(r.data))
            .catch(() => setSma50(null));
        }
      }
    } catch (err) {
      setQuote(null);
      setHistory(null);
      setError(
        err?.response?.data?.message ||
          'Unable to load authorised market data. Check provider configuration and backend status.'
      );
    } finally {
      setLoading(false);
    }
  }, [symbol, exchange, timeframe, selectedStock, setSelectedStock]);

  useEffect(() => {
    loadAnalysis();
  }, [loadAnalysis]);

  if (!symbol) {
    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">Live Stock Analysis</h1>
            <p className="page-subtitle">
              Select a company from Stock Search to inspect real market quotes, OHLCV history, and
              Java-calculated technical observations.
            </p>
          </div>
        </div>
        <EmptyState
          icon={<Search size={32} />}
          title="No Stock Selected Yet"
          description="Search for an NSE, BSE, or global company (such as Infosys, TCS, Reliance Industries, HDFC Bank, or ICICI Bank) to launch analysis."
        >
          <Link to="/search" className="btn-primary" style={{ textDecoration: 'none' }}>
            Go to Stock Search
          </Link>
        </EmptyState>
      </div>
    );
  }

  const currency = quote?.currency || selectedStock?.currency || 'INR';
  const supportedTimeframes = quote?.supportedTimeframes || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="page-title" style={{ marginBottom: 0 }}>
              {quote?.companyName || selectedStock?.companyName || symbol}
            </h1>
            <span className="badge badge-info mono">
              {symbol} {exchange ? `• ${exchange}` : ''}
            </span>
            {quote && <StatusBadge status={quote.dataFreshness} label={`Data: ${quote.dataFreshness}`} />}
          </div>
          <p className="page-subtitle" style={{ marginTop: 6 }}>
            {quote
              ? `Source: ${quote.dataSource} • Last updated: ${quote.lastUpdated}`
              : 'Requesting authorised market-data quote and historical candles...'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="icon-btn" onClick={loadAnalysis} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
          <Link to="/search" className="icon-btn" style={{ textDecoration: 'none' }}>
            Change Stock
          </Link>
        </div>
      </div>

      {/* Timeframe selector */}
      <div className="card" style={{ marginBottom: 18, padding: '12px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Clock size={15} color="var(--text-muted)" />
            <span className="metric-meta" style={{ fontWeight: 600 }}>
              Timeframe:
            </span>
            {TIMEFRAME_OPTIONS.map((tf) => {
              const unsupported =
                supportedTimeframes.length > 0 && !supportedTimeframes.includes(tf.value);
              return (
                <button
                  key={tf.value}
                  type="button"
                  disabled={unsupported}
                  title={unsupported ? 'Not supported by current market-data provider' : tf.label}
                  className={timeframe === tf.value ? 'btn-primary' : 'icon-btn'}
                  style={unsupported ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                  onClick={() => setTimeframe(tf.value)}
                >
                  {tf.label}
                </button>
              );
            })}
          </div>
          {history && (
            <span className="metric-meta mono">{history.candleCount} OHLCV candles loaded</span>
          )}
        </div>
      </div>

      {error && (
        <div className="card" style={{ marginBottom: 24, borderLeft: '3px solid var(--accent-primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ flex: 1, minWidth: 240 }}>
              <h2 className="card-title" style={{ marginBottom: 6 }}>
                {/provider is not configured/i.test(error)
                  ? 'Market Data Access Required'
                  : 'Market Data Notice'}
              </h2>
              <p className="metric-meta" style={{ margin: 0, lineHeight: 1.6 }}>
                {error}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {/provider is not configured/i.test(error) && (
                <Link to="/settings" className="btn-primary" style={{ textDecoration: 'none' }}>
                  Connect Provider in Settings →
                </Link>
              )}
              <button type="button" className="icon-btn" onClick={loadAnalysis}>
                Retry
              </button>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingState message={`Fetching ${symbol} (${timeframe}) market data and running Java indicators...`} />
      ) : quote ? (
        <>
          {quote.freshnessNote && (
            <div className="card" style={{ marginBottom: 18, padding: '10px 16px', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              <strong>Freshness Disclosure:</strong> {quote.freshnessNote}
            </div>
          )}

          {/* Quote Metrics Strip */}
          <div className="grid-4">
            <div className="card">
              <div className="metric-meta">Last Price</div>
              <div className="metric-value mono">{formatCurrency(quote.lastPrice, currency)}</div>
              <div
                className="mono"
                style={{
                  fontSize: 13,
                  color:
                    quote.percentChange > 0
                      ? 'var(--bullish)'
                      : quote.percentChange < 0
                        ? 'var(--bearish)'
                        : 'var(--text-secondary)',
                }}
              >
                {formatPercent(quote.percentChange)} ({formatNumber(quote.change)})
              </div>
            </div>

            <div className="card">
              <div className="metric-meta">Open / Previous Close</div>
              <div className="metric-value mono">{formatCurrency(quote.open, currency)}</div>
              <div className="metric-meta mono">
                Prev Close: {formatCurrency(quote.previousClose, currency)}
              </div>
            </div>

            <div className="card">
              <div className="metric-meta">Day High / Day Low</div>
              <div className="metric-value mono">{formatCurrency(quote.dayHigh, currency)}</div>
              <div className="metric-meta mono">Low: {formatCurrency(quote.dayLow, currency)}</div>
            </div>

            <div className="card">
              <div className="metric-meta">Trading Volume</div>
              <div className="metric-value mono">{formatNumber(quote.volume, 0)}</div>
              <div className="metric-meta">
                Rel. Volume: <strong className="mono">{formatNumber(volumeData?.relativeVolume)}x</strong>
              </div>
            </div>
          </div>

          {/* Embedded Interactive Candlestick + EMA 20/50 Preview */}
          {history?.candles?.length > 0 && (
            <div className="card" style={{ marginBottom: 18, padding: 14 }}>
              <div className="card-header">
                <h2 className="card-title">Interactive Price &amp; Volume Chart ({timeframe})</h2>
                <Link to="/chart" className="icon-btn" style={{ textDecoration: 'none' }}>
                  Full Chart &amp; Manual Levels
                </Link>
              </div>
              <CandlestickChart
                candles={history.candles}
                timeframe={timeframe}
                theme={theme}
                height={360}
                showVolume
                overlays={[
                  ...(emaData?.periods?.[20]?.series
                    ? [{ label: 'EMA 20', color: '#38bdf8', series: emaData.periods[20].series }]
                    : []),
                  ...(emaData?.periods?.[50]?.series
                    ? [{ label: 'EMA 50', color: '#f59e0b', series: emaData.periods[50].series }]
                    : []),
                ]}
              />
            </div>
          )}

          {/* Java Calculation Engine Summary */}
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">
                  <Activity size={16} color="var(--accent-primary)" />
                  EMA &amp; SMA Technical Observations (Java Engine)
                </h2>
                {emaData?.alignment && (
                  <StatusBadge status="HISTORICAL" label={emaData.alignment.status} />
                )}
              </div>
              <div className="grid-2" style={{ marginBottom: 12 }}>
                <div>
                  <div className="metric-meta">EMA 20</div>
                  <div className="mono" style={{ fontWeight: 600, fontSize: 16 }}>
                    {formatCurrency(emaData?.periods?.[20]?.latestValue, currency)}
                  </div>
                </div>
                <div>
                  <div className="metric-meta">EMA 50</div>
                  <div className="mono" style={{ fontWeight: 600, fontSize: 16 }}>
                    {formatCurrency(emaData?.periods?.[50]?.latestValue, currency)}
                  </div>
                </div>
                <div>
                  <div className="metric-meta">SMA 20</div>
                  <div className="mono" style={{ fontWeight: 600, fontSize: 16 }}>
                    {formatCurrency(sma20?.latestValue, currency)}
                  </div>
                </div>
                <div>
                  <div className="metric-meta">SMA 50</div>
                  <div className="mono" style={{ fontWeight: 600, fontSize: 16 }}>
                    {formatCurrency(sma50?.latestValue, currency)}
                  </div>
                </div>
              </div>
              <p className="metric-meta" style={{ lineHeight: 1.55, margin: 0 }}>
                {emaData?.alignment?.explanation ||
                  'Load at least 50 candles to evaluate EMA 20 / EMA 50 alignment.'}
              </p>
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Volume &amp; Potential Support/Resistance</h2>
                {volumeData?.volumeSpike && <StatusBadge status="DELAYED" label="Volume Spike" />}
              </div>
              <p className="metric-meta" style={{ lineHeight: 1.55, marginTop: 0 }}>
                <strong>Volume Observation:</strong>{' '}
                {volumeData?.priceVolumeObservation || 'Insufficient candles for volume analysis.'}
              </p>
              <div style={{ display: 'grid', gap: 8, fontSize: 13 }}>
                <div>
                  <span style={{ color: 'var(--bullish)', fontWeight: 600 }}>Nearest Potential Support: </span>
                  <span className="mono">
                    {srData?.potentialSupportZones?.[0]
                      ? `${formatCurrency(srData.potentialSupportZones[0].lowerBound, currency)} – ${formatCurrency(srData.potentialSupportZones[0].upperBound, currency)}`
                      : '—'}
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--bearish)', fontWeight: 600 }}>Nearest Potential Resistance: </span>
                  <span className="mono">
                    {srData?.potentialResistanceZones?.[0]
                      ? `${formatCurrency(srData.potentialResistanceZones[0].lowerBound, currency)} – ${formatCurrency(srData.potentialResistanceZones[0].upperBound, currency)}`
                      : '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <CompleteAnalysisReportPanel
            symbol={symbol}
            exchange={exchange}
            timeframe={timeframe}
            currency={currency}
          />
        </>
      ) : null}
    </div>
  );
}
