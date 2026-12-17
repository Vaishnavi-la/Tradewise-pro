import React, { useEffect, useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { useSelectedStock } from '../hooks/SelectedStockContext';
import { useStockHistory } from '../hooks/useStockHistory';
import { analyzeEma, analyzeSingleEma, analyzeSma } from '../services/api';
import { CandlestickChart } from '../charts/CandlestickChart';
import { StockHeaderBar } from '../components/Common/StockHeaderBar';
import { ErrorBanner, LoadingState } from '../components/Common/FeedbackStates';
import { StatusBadge } from '../components/Common/StatusBadge';
import { formatCurrency, formatPercent } from '../utils/formatters';

const STANDARD_EMA_PERIODS = [9, 20, 50, 100, 200];
const STANDARD_SMA_PERIODS = [20, 50, 100, 200];

const LINE_COLORS = {
  EMA9: '#a855f7',
  EMA20: '#38bdf8',
  EMA50: '#f59e0b',
  EMA100: '#ec4899',
  EMA200: '#ef4444',
  CUSTOM_EMA: '#14b8a6',
  SMA20: '#22c55e',
  SMA50: '#fb923c',
  SMA100: '#818cf8',
  SMA200: '#94a3b8',
};

export function MovingAveragesPage({ theme = 'dark' }) {
  const { selectedStock, timeframe } = useSelectedStock();
  const { history, candles, loading, error, refresh } = useStockHistory(
    selectedStock?.symbol,
    selectedStock?.exchange,
    timeframe,
    250
  );

  const [customPeriodInput, setCustomPeriodInput] = useState('13');
  const [customEma, setCustomEma] = useState(null);
  const [customError, setCustomError] = useState(null);
  const [multiEma, setMultiEma] = useState(null);
  const [smaMap, setSmaMap] = useState({});
  const [calcLoading, setCalcLoading] = useState(false);

  const [visibleLines, setVisibleLines] = useState({
    EMA9: false,
    EMA20: true,
    EMA50: true,
    EMA100: false,
    EMA200: false,
    CUSTOM_EMA: false,
    SMA20: false,
    SMA50: false,
    SMA100: false,
    SMA200: false,
  });

  useEffect(() => {
    let cancelled = false;
    if (!candles.length) {
      setMultiEma(null);
      setSmaMap({});
      setCustomEma(null);
      return undefined;
    }

    setCalcLoading(true);
    const smaPromises = STANDARD_SMA_PERIODS.map((p) =>
      candles.length >= p
        ? analyzeSma(candles, p).then((res) => [p, res.data]).catch(() => [p, null])
        : Promise.resolve([p, null])
    );

    Promise.all([
      analyzeEma(candles, STANDARD_EMA_PERIODS)
        .then((res) => res.data)
        .catch(() => null),
      Promise.all(smaPromises),
    ]).then(([emaResult, smaEntries]) => {
      if (cancelled) return;
      setMultiEma(emaResult);
      setSmaMap(Object.fromEntries(smaEntries));
      setCalcLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [candles]);

  const handleCalculateCustomEma = async (e) => {
    e.preventDefault();
    const p = Number(customPeriodInput);
    if (!Number.isInteger(p) || p < 2 || p > 500) {
      setCustomError('Enter an integer EMA period between 2 and 500.');
      return;
    }
    setCustomError(null);
    try {
      const res = await analyzeSingleEma(candles, p);
      setCustomEma(res.data);
      setVisibleLines((prev) => ({ ...prev, CUSTOM_EMA: true }));
    } catch (err) {
      setCustomEma(null);
      setCustomError(err?.response?.data?.message || 'Unable to calculate custom EMA.');
    }
  };

  const latestClose = candles.length ? candles[candles.length - 1].close : null;
  const currency = history?.currency || selectedStock?.currency || 'INR';

  const overlays = useMemo(() => {
    const list = [];
    for (const p of STANDARD_EMA_PERIODS) {
      const key = `EMA${p}`;
      const series = multiEma?.periods?.[p]?.series;
      if (visibleLines[key] && series) {
        list.push({ label: `EMA ${p}`, color: LINE_COLORS[key], series });
      }
    }
    if (visibleLines.CUSTOM_EMA && customEma?.series) {
      list.push({
        label: `EMA ${customEma.period}`,
        color: LINE_COLORS.CUSTOM_EMA,
        series: customEma.series,
      });
    }
    for (const p of STANDARD_SMA_PERIODS) {
      const key = `SMA${p}`;
      const series = smaMap[p]?.series;
      if (visibleLines[key] && series) {
        list.push({ label: `SMA ${p}`, color: LINE_COLORS[key], dashed: true, series });
      }
    }
    return list;
  }, [visibleLines, multiEma, customEma, smaMap]);

  if (!selectedStock) {
    return (
      <StockHeaderBar
        title="EMA & SMA Analysis"
        subtitle="SMA-seeded Exponential and Simple Moving Averages computed exclusively in Java."
      />
    );
  }

  const distancePct = (val) => {
    if (!latestClose || !val) return null;
    return ((latestClose - val) / val) * 100;
  };

  return (
    <div>
      <StockHeaderBar
        title="EMA & SMA Analysis"
        subtitle="EMA 9/20/50/100/200, custom EMA period, and SMA 20/50/100/200 via Java Spring Boot engine."
        history={history}
        loading={loading || calcLoading}
        onRefresh={refresh}
      />

      {error && <ErrorBanner message={error} onRetry={refresh} />}

      {loading || calcLoading ? (
        <LoadingState message="Computing EMA and SMA series in Java calculation engine..." />
      ) : candles.length > 0 ? (
        <>
          {/* Alignment Observation Card */}
          {multiEma?.alignment && (
            <div className="card" style={{ marginBottom: 18 }}>
              <div className="card-header">
                <h2 className="card-title">
                  <TrendingUp size={16} color="var(--accent-primary)" />
                  EMA 20 / EMA 50 Structural Alignment
                </h2>
                <StatusBadge
                  status={
                    multiEma.alignment.status === 'BULLISH_ALIGNMENT'
                      ? 'UP'
                      : multiEma.alignment.status === 'BEARISH_ALIGNMENT'
                        ? 'UNREACHABLE'
                        : 'DELAYED'
                  }
                  label={multiEma.alignment.status}
                />
              </div>
              <p style={{ margin: '0 0 8px', fontSize: 13.5 }}>{multiEma.alignment.explanation}</p>
              <p className="metric-meta" style={{ margin: 0 }}>
                {multiEma.alignment.disclaimer}
              </p>
            </div>
          )}

          {/* Chart & Toggle Bar */}
          <div className="card" style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, alignItems: 'center' }}>
              {Object.keys(visibleLines).map((key) => {
                if (key === 'CUSTOM_EMA' && !customEma) return null;
                const label =
                  key === 'CUSTOM_EMA' ? `EMA ${customEma.period} (Custom)` : key.replace(/(\D+)(\d+)/, '$1 $2');
                return (
                  <button
                    key={key}
                    type="button"
                    className={visibleLines[key] ? 'btn-primary' : 'icon-btn'}
                    onClick={() => setVisibleLines((prev) => ({ ...prev, [key]: !prev[key] }))}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: LINE_COLORS[key],
                        display: 'inline-block',
                      }}
                    />
                    {label}
                  </button>
                );
              })}

              <form onSubmit={handleCalculateCustomEma} style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
                <input
                  type="number"
                  min={2}
                  max={500}
                  value={customPeriodInput}
                  onChange={(e) => setCustomPeriodInput(e.target.value)}
                  className="input-sm mono"
                  style={{ width: 90 }}
                  aria-label="Custom EMA period"
                />
                <button type="submit" className="icon-btn">
                  Calc Custom EMA
                </button>
              </form>
            </div>
            {customError && <p style={{ color: 'var(--bearish)', fontSize: 12.5 }}>{customError}</p>}

            <CandlestickChart
              candles={candles}
              timeframe={timeframe}
              theme={theme}
              height={390}
              showVolume={false}
              overlays={overlays}
            />
          </div>

          {/* EMA & SMA Comparison Tables */}
          <div className="grid-2">
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
                <h2 className="card-title">Exponential Moving Averages (EMA)</h2>
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Alpha</th>
                    <th>Latest Value</th>
                    <th>Price vs EMA</th>
                  </tr>
                </thead>
                <tbody>
                  {STANDARD_EMA_PERIODS.map((p) => {
                    const data = multiEma?.periods?.[p];
                    return (
                      <tr key={p}>
                        <td className="mono">EMA {p}</td>
                        <td className="mono">{data ? data.alpha : '—'}</td>
                        <td className="mono">
                          {data ? formatCurrency(data.latestValue, currency) : `Need ${p} candles`}
                        </td>
                        <td className="mono">{data ? formatPercent(distancePct(data.latestValue)) : '—'}</td>
                      </tr>
                    );
                  })}
                  {customEma && (
                    <tr>
                      <td className="mono">EMA {customEma.period} (Custom)</td>
                      <td className="mono">{customEma.alpha}</td>
                      <td className="mono">{formatCurrency(customEma.latestValue, currency)}</td>
                      <td className="mono">{formatPercent(distancePct(customEma.latestValue))}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
                <h2 className="card-title">Simple Moving Averages (SMA)</h2>
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Latest Value</th>
                    <th>Price vs SMA</th>
                  </tr>
                </thead>
                <tbody>
                  {STANDARD_SMA_PERIODS.map((p) => {
                    const data = smaMap[p];
                    return (
                      <tr key={p}>
                        <td className="mono">SMA {p}</td>
                        <td className="mono">
                          {data ? formatCurrency(data.latestValue, currency) : `Need ${p} candles`}
                        </td>
                        <td className="mono">{data ? formatPercent(distancePct(data.latestValue)) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div style={{ padding: 16 }}>
                <code className="formula-code mono" style={{ margin: 0 }}>
                  SMA(n) = Sum(last n closes) / n | Alpha = 2/(n+1) | EMA(t) = Close(t)×Alpha + EMA(t-1)×(1-Alpha)
                </code>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
