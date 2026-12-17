import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { useSelectedStock } from '../hooks/SelectedStockContext';
import { useStockHistory } from '../hooks/useStockHistory';
import { analyzeVolume } from '../services/api';
import { StockHeaderBar } from '../components/Common/StockHeaderBar';
import { ErrorBanner, LoadingState } from '../components/Common/FeedbackStates';
import { StatusBadge } from '../components/Common/StatusBadge';
import { formatCurrency, formatNumber, formatPercent } from '../utils/formatters';

export function VolumeAnalysisPage() {
  const { selectedStock, timeframe } = useSelectedStock();
  const { history, candles, loading, error, refresh } = useStockHistory(
    selectedStock?.symbol,
    selectedStock?.exchange,
    timeframe,
    200
  );

  const [lookback, setLookback] = useState(20);
  const [spikeThreshold, setSpikeThreshold] = useState(1.5);
  const [showProfile, setShowProfile] = useState(true);
  const [volData, setVolData] = useState(null);
  const [calcError, setCalcError] = useState(null);
  const [calcLoading, setCalcLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (candles.length < 2) {
      setVolData(null);
      return undefined;
    }

    const effectiveLookback = Math.min(Math.max(2, Number(lookback) || 20), candles.length);
    setCalcLoading(true);
    setCalcError(null);

    analyzeVolume(candles, effectiveLookback, showProfile, Number(spikeThreshold) || 1.5)
      .then((res) => {
        if (!cancelled) setVolData(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setVolData(null);
          setCalcError(err?.response?.data?.message || 'Volume calculation failed.');
        }
      })
      .finally(() => {
        if (!cancelled) setCalcLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [candles, lookback, spikeThreshold, showProfile]);

  const recentBars = useMemo(() => {
    return candles.slice(-40).map((c) => ({
      date: String(c.timestamp).slice(0, 10),
      volume: Number(c.volume || 0),
      bullish: Number(c.close) >= Number(c.open),
    }));
  }, [candles]);

  const currency = history?.currency || selectedStock?.currency || 'INR';

  if (!selectedStock) {
    return (
      <StockHeaderBar
        title="Volume Analysis"
        subtitle="Relative volume, spikes, bullish vs. bearish participation, volume trend, and optional Volume Profile."
      />
    );
  }

  return (
    <div>
      <StockHeaderBar
        title="Volume Analysis"
        subtitle="Java VolumeAnalysisService metrics comparing volume participation against price movement."
        history={history}
        loading={loading || calcLoading}
        onRefresh={refresh}
        extraControls={
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <label className="metric-meta">
              Lookback:{' '}
              <input
                type="number"
                min={2}
                max={100}
                value={lookback}
                onChange={(e) => setLookback(Number(e.target.value))}
                className="input-sm mono"
                style={{ width: 68 }}
              />
            </label>
            <label className="metric-meta">
              Spike ≥{' '}
              <input
                type="number"
                step="0.1"
                min={1.1}
                max={5}
                value={spikeThreshold}
                onChange={(e) => setSpikeThreshold(Number(e.target.value))}
                className="input-sm mono"
                style={{ width: 64 }}
              />
              x
            </label>
            <button
              type="button"
              className={showProfile ? 'btn-primary' : 'icon-btn'}
              onClick={() => setShowProfile((v) => !v)}
            >
              Volume Profile
            </button>
          </div>
        }
      />

      {(error || calcError) && <ErrorBanner message={error || calcError} onRetry={refresh} />}

      {loading || calcLoading ? (
        <LoadingState message="Analyzing volume participation in Java engine..." />
      ) : volData ? (
        <>
          <div className="grid-4">
            <div className="card">
              <div className="metric-meta">Current Volume</div>
              <div className="metric-value mono">{formatNumber(volData.currentVolume, 0)}</div>
              <div className="metric-meta mono">
                Change vs Prev: {formatPercent(volData.volumeChangePercent)}
              </div>
            </div>

            <div className="card">
              <div className="metric-meta">Average Volume ({volData.lookbackPeriod} bars)</div>
              <div className="metric-value mono">{formatNumber(volData.averageVolume, 0)}</div>
              <div className="metric-meta">
                Trend: <strong className="mono">{volData.volumeTrend}</strong>
              </div>
            </div>

            <div className="card">
              <div className="card-header" style={{ marginBottom: 4 }}>
                <span className="metric-meta">Relative Volume</span>
                {volData.volumeSpike && <StatusBadge status="DELAYED" label="SPIKE" />}
              </div>
              <div className="metric-value mono">
                {volData.relativeVolume !== null ? `${formatNumber(volData.relativeVolume)}x` : '—'}
              </div>
              <div className="metric-meta">Threshold: {volData.spikeThreshold}x average</div>
            </div>

            <div className="card">
              <div className="metric-meta">Bullish vs. Bearish Volume</div>
              <div className="mono" style={{ color: 'var(--bullish)', fontWeight: 600, marginTop: 6 }}>
                Up Candles: {formatNumber(volData.bullishCandleVolume, 0)}
              </div>
              <div className="mono" style={{ color: 'var(--bearish)', fontWeight: 600, marginTop: 4 }}>
                Down Candles: {formatNumber(volData.bearishCandleVolume, 0)}
              </div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 18 }}>
            <div className="card-header">
              <h2 className="card-title">
                <BarChart3 size={16} color="var(--accent-primary)" />
                Price &amp; Volume Observation
              </h2>
            </div>
            <p style={{ margin: '0 0 8px', fontSize: 13.5 }}>{volData.priceVolumeObservation}</p>
            <code className="formula-code mono">{volData.formula}</code>
            <p className="metric-meta" style={{ margin: 0 }}>
              {volData.explanation}
            </p>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Recent Session Volume vs. Average Baseline</h2>
              </div>
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer>
                  <BarChart data={recentBars}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="date" stroke="var(--text-secondary)" fontSize={11} />
                    <YAxis stroke="var(--text-secondary)" fontSize={11} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <ReferenceLine y={Number(volData.averageVolume)} stroke="#f59e0b" strokeDasharray="4 4" />
                    <Bar dataKey="volume" radius={[4, 4, 0, 0]}>
                      {recentBars.map((entry, idx) => (
                        <Cell key={idx} fill={entry.bullish ? '#10b981' : '#ef4444'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {showProfile && (
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Volume Profile (Volume at Price Zones)</h2>
                  <StatusBadge status="HISTORICAL" label="HVN Highlighted" />
                </div>
                {volData.volumeProfile?.length > 0 ? (
                  <>
                    <div style={{ width: '100%', height: 230 }}>
                      <ResponsiveContainer>
                        <BarChart
                          layout="vertical"
                          data={volData.volumeProfile.map((b) => ({
                            zone: `${formatCurrency(b.priceFrom, currency, 0)}–${formatCurrency(b.priceTo, currency, 0)}`,
                            volume: Number(b.totalVolume),
                            hvn: b.highVolumeNode,
                          }))}
                          margin={{ left: 30 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                          <XAxis type="number" stroke="var(--text-secondary)" fontSize={11} />
                          <YAxis type="category" dataKey="zone" stroke="var(--text-secondary)" fontSize={11} width={110} />
                          <RechartsTooltip
                            contentStyle={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-strong)',
                              borderRadius: 8,
                              fontSize: 12,
                            }}
                          />
                          <Bar dataKey="volume" radius={[0, 4, 4, 0]}>
                            {volData.volumeProfile.map((b, idx) => (
                              <Cell key={idx} fill={b.highVolumeNode ? '#38bdf8' : '#475569'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <p className="metric-meta" style={{ margin: '8px 0 0' }}>
                      High-Volume Nodes (highlighted in blue) indicate price ranges with heavy
                      historical trading activity, which often behave as consolidation or reaction
                      zones.
                    </p>
                  </>
                ) : (
                  <p className="metric-meta">Volume Profile unavailable for current candle set.</p>
                )}
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
