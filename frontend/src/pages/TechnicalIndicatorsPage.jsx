import React, { useEffect, useMemo, useState } from 'react';
import {
  ComposedChart,
  LineChart,
  Line,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { SlidersHorizontal } from 'lucide-react';
import { useSelectedStock } from '../hooks/SelectedStockContext';
import { useStockHistory } from '../hooks/useStockHistory';
import {
  analyzeAdx,
  analyzeAtr,
  analyzeBollinger,
  analyzeMacd,
  analyzeRsi,
  analyzeStochastic,
  analyzeVwap,
} from '../services/api';
import { CandlestickChart } from '../charts/CandlestickChart';
import { StockHeaderBar } from '../components/Common/StockHeaderBar';
import { ErrorBanner, LoadingState } from '../components/Common/FeedbackStates';
import { StatusBadge } from '../components/Common/StatusBadge';
import { isIntradayTimeframe } from '../utils/chartUtils';
import { formatCurrency, formatNumber, formatPercent } from '../utils/formatters';

export function TechnicalIndicatorsPage({ theme = 'dark' }) {
  const { selectedStock, timeframe } = useSelectedStock();
  const { history, candles, loading, error, refresh } = useStockHistory(
    selectedStock?.symbol,
    selectedStock?.exchange,
    timeframe,
    250
  );

  const [rsiPeriod, setRsiPeriod] = useState(14);
  const [bbPeriod, setBbPeriod] = useState(20);
  const [bbMult, setBbMult] = useState(2);
  const [atrPeriod, setAtrPeriod] = useState(14);
  const [stochK, setStochK] = useState(14);
  const [stochD, setStochD] = useState(3);
  const [adxPeriod, setAdxPeriod] = useState(14);

  const [results, setResults] = useState({});
  const [calcLoading, setCalcLoading] = useState(false);

  const intraday = isIntradayTimeframe(timeframe);

  useEffect(() => {
    let cancelled = false;
    if (!candles.length) {
      setResults({});
      return undefined;
    }

    setCalcLoading(true);
    Promise.allSettled([
      analyzeRsi(candles, Number(rsiPeriod) || 14),
      analyzeMacd(candles, 12, 26, 9),
      analyzeBollinger(candles, Number(bbPeriod) || 20, Number(bbMult) || 2),
      analyzeAtr(candles, Number(atrPeriod) || 14),
      analyzeStochastic(candles, Number(stochK) || 14, Number(stochD) || 3),
      intraday ? analyzeVwap(candles) : Promise.reject(new Error('Intraday only')),
      analyzeAdx(candles, Number(adxPeriod) || 14),
    ]).then(([rsi, macd, bb, atr, stoch, vwap, adx]) => {
      if (cancelled) return;
      setResults({
        rsi: rsi.status === 'fulfilled' ? rsi.value.data : null,
        macd: macd.status === 'fulfilled' ? macd.value.data : null,
        bb: bb.status === 'fulfilled' ? bb.value.data : null,
        atr: atr.status === 'fulfilled' ? atr.value.data : null,
        stoch: stoch.status === 'fulfilled' ? stoch.value.data : null,
        vwap: vwap.status === 'fulfilled' ? vwap.value.data : null,
        adx: adx.status === 'fulfilled' ? adx.value.data : null,
      });
      setCalcLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [candles, rsiPeriod, bbPeriod, bbMult, atrPeriod, stochK, stochD, adxPeriod, intraday]);

  const currency = history?.currency || selectedStock?.currency || 'INR';

  const priceOverlays = useMemo(() => {
    const list = [];
    if (results.bb?.series) {
      list.push({
        label: 'BB Upper',
        color: '#38bdf8',
        dashed: true,
        series: results.bb.series.map((p) => ({ timestamp: p.timestamp, value: p.upperBand })),
      });
      list.push({
        label: 'BB Middle',
        color: '#94a3b8',
        series: results.bb.series.map((p) => ({ timestamp: p.timestamp, value: p.middleBand })),
      });
      list.push({
        label: 'BB Lower',
        color: '#38bdf8',
        dashed: true,
        series: results.bb.series.map((p) => ({ timestamp: p.timestamp, value: p.lowerBand })),
      });
    }
    if (results.vwap?.series) {
      list.push({
        label: 'Session VWAP',
        color: '#f59e0b',
        series: results.vwap.series.map((p) => ({ timestamp: p.timestamp, value: p.vwap })),
      });
    }
    return list;
  }, [results.bb, results.vwap]);

  const rsiChartData = useMemo(() => {
    return (results.rsi?.series || [])
      .filter((p) => p.value !== null)
      .slice(-60)
      .map((p) => ({ date: String(p.timestamp).slice(0, 10), rsi: Number(p.value) }));
  }, [results.rsi]);

  const macdChartData = useMemo(() => {
    return (results.macd?.series || [])
      .filter((p) => p.histogram !== null)
      .slice(-60)
      .map((p) => ({
        date: String(p.timestamp).slice(0, 10),
        macd: Number(p.macdLine),
        signal: Number(p.signalLine),
        histogram: Number(p.histogram),
      }));
  }, [results.macd]);

  if (!selectedStock) {
    return (
      <StockHeaderBar
        title="Technical Indicators"
        subtitle="RSI, MACD, Bollinger Bands, ATR, Stochastic Oscillator, Session VWAP, and ADX calculated in Java."
      />
    );
  }

  return (
    <div>
      <StockHeaderBar
        title="Technical Indicators"
        subtitle="Explainable momentum, volatility, and trend-strength indicators computed in Java Spring Boot."
        history={history}
        loading={loading || calcLoading}
        onRefresh={refresh}
      />

      {error && <ErrorBanner message={error} onRetry={refresh} />}

      {/* Parameter Configuration Bar */}
      <div className="card" style={{ marginBottom: 18, padding: '12px 16px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', fontSize: 12.5 }}>
          <SlidersHorizontal size={15} color="var(--accent-primary)" />
          <label className="metric-meta">
            RSI:{' '}
            <input type="number" min={2} max={100} value={rsiPeriod} onChange={(e) => setRsiPeriod(Number(e.target.value))} className="input-sm mono" style={{ width: 62 }} />
          </label>
          <label className="metric-meta">
            BB Period:{' '}
            <input type="number" min={2} max={100} value={bbPeriod} onChange={(e) => setBbPeriod(Number(e.target.value))} className="input-sm mono" style={{ width: 62 }} />
          </label>
          <label className="metric-meta">
            BB σ:{' '}
            <input type="number" step="0.5" min={0.5} max={4} value={bbMult} onChange={(e) => setBbMult(Number(e.target.value))} className="input-sm mono" style={{ width: 62 }} />
          </label>
          <label className="metric-meta">
            ATR:{' '}
            <input type="number" min={1} max={100} value={atrPeriod} onChange={(e) => setAtrPeriod(Number(e.target.value))} className="input-sm mono" style={{ width: 62 }} />
          </label>
          <label className="metric-meta">
            Stoch K/D:{' '}
            <input type="number" min={2} max={100} value={stochK} onChange={(e) => setStochK(Number(e.target.value))} className="input-sm mono" style={{ width: 56 }} /> /
            <input type="number" min={1} max={50} value={stochD} onChange={(e) => setStochD(Number(e.target.value))} className="input-sm mono" style={{ width: 52 }} />
          </label>
          <label className="metric-meta">
            ADX:{' '}
            <input type="number" min={2} max={100} value={adxPeriod} onChange={(e) => setAdxPeriod(Number(e.target.value))} className="input-sm mono" style={{ width: 62 }} />
          </label>
        </div>
      </div>

      {loading || calcLoading ? (
        <LoadingState message="Calculating RSI, MACD, Bollinger Bands, ATR, Stochastic, VWAP, and ADX in Java..." />
      ) : candles.length > 0 ? (
        <>
          {/* Summary Metric Cards */}
          <div className="grid-4">
            <div className="card">
              <div className="card-header" style={{ marginBottom: 4 }}>
                <span className="metric-meta">RSI ({rsiPeriod})</span>
                {results.rsi && <StatusBadge status="HISTORICAL" label={results.rsi.referenceZone} />}
              </div>
              <div className="metric-value mono">{formatNumber(results.rsi?.latestValue)}</div>
              <div className="metric-meta">{results.rsi?.divergenceObservation || 'Need more candles'}</div>
            </div>

            <div className="card">
              <div className="metric-meta">ATR ({atrPeriod}) &amp; Volatility</div>
              <div className="metric-value mono">{formatCurrency(results.atr?.latestAtr, currency)}</div>
              <div className="metric-meta">
                ATR%: <strong className="mono">{formatPercent(results.atr?.latestAtrPercent)}</strong>
              </div>
            </div>

            <div className="card">
              <div className="metric-meta">Stochastic ({stochK}, {stochD})</div>
              <div className="metric-value mono">
                %K {formatNumber(results.stoch?.latestK)} / %D {formatNumber(results.stoch?.latestD)}
              </div>
              <div className="metric-meta">{results.stoch?.observation || 'Need more candles'}</div>
            </div>

            <div className="card">
              <div className="metric-meta">ADX ({adxPeriod}) Trend Strength</div>
              <div className="metric-value mono">{formatNumber(results.adx?.latestAdx)}</div>
              <div className="metric-meta mono">
                +DI: {formatNumber(results.adx?.latestPlusDI)} | -DI: {formatNumber(results.adx?.latestMinusDI)}
              </div>
            </div>
          </div>

          {/* Bollinger Bands + VWAP Overlay Chart */}
          <div className="card" style={{ marginBottom: 18 }}>
            <div className="card-header">
              <h2 className="card-title">
                Bollinger Bands ({bbPeriod}, {bbMult}σ) {intraday ? '& Session VWAP' : ''}
              </h2>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {results.bb?.latest && (
                  <span className="badge badge-info mono">
                    Bandwidth: {formatPercent(results.bb.latest.bandwidthPercent)}
                  </span>
                )}
                {results.vwap && (
                  <span className="badge badge-warning mono">
                    VWAP: {formatCurrency(results.vwap.latestVwap, currency)}
                  </span>
                )}
              </div>
            </div>
            <CandlestickChart
              candles={candles}
              timeframe={timeframe}
              theme={theme}
              height={360}
              showVolume={false}
              overlays={priceOverlays}
            />
            {results.bb && (
              <p className="metric-meta" style={{ marginTop: 10, marginBottom: 0 }}>
                <strong>Bollinger Bands:</strong> {results.bb.explanation}{' '}
                {!intraday && 'Session VWAP activates automatically when an intraday timeframe (15m–4h) is selected.'}
              </p>
            )}
          </div>

          {/* RSI & MACD Visual Subcharts */}
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">RSI ({rsiPeriod}) Momentum Oscillator</h2>
              </div>
              {rsiChartData.length > 0 ? (
                <div style={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer>
                    <LineChart data={rsiChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                      <XAxis dataKey="date" stroke="var(--text-secondary)" fontSize={11} />
                      <YAxis domain={[0, 100]} stroke="var(--text-secondary)" fontSize={11} />
                      <RechartsTooltip contentStyle={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)', borderRadius: 8, fontSize: 12 }} />
                      <ReferenceLine y={70} stroke="#ef4444" strokeDasharray="4 4" />
                      <ReferenceLine y={30} stroke="#10b981" strokeDasharray="4 4" />
                      <Line type="monotone" dataKey="rsi" stroke="#38bdf8" dot={false} strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="metric-meta">Insufficient candles for RSI({rsiPeriod}).</p>
              )}
              {results.rsi && (
                <p className="metric-meta" style={{ marginTop: 10, marginBottom: 0 }}>
                  {results.rsi.explanation}
                </p>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">MACD (12, 26, 9)</h2>
                {results.macd && (
                  <StatusBadge status="HISTORICAL" label={results.macd.crossoverObservation.split(' ')[0]} />
                )}
              </div>
              {macdChartData.length > 0 ? (
                <div style={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer>
                    <ComposedChart data={macdChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                      <XAxis dataKey="date" stroke="var(--text-secondary)" fontSize={11} />
                      <YAxis stroke="var(--text-secondary)" fontSize={11} />
                      <RechartsTooltip contentStyle={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)', borderRadius: 8, fontSize: 12 }} />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      <Bar dataKey="histogram">
                        {macdChartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.histogram >= 0 ? '#10b981' : '#ef4444'} />
                        ))}
                      </Bar>
                      <Line type="monotone" dataKey="macd" stroke="#38bdf8" dot={false} strokeWidth={2} />
                      <Line type="monotone" dataKey="signal" stroke="#f59e0b" dot={false} strokeWidth={2} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="metric-meta">Insufficient candles for MACD(12, 26, 9) (needs at least 34 candles).</p>
              )}
              {results.macd && (
                <p className="metric-meta" style={{ marginTop: 10, marginBottom: 0 }}>
                  <strong>Observation:</strong> {results.macd.crossoverObservation}. {results.macd.explanation}
                </p>
              )}
            </div>
          </div>

          {/* Beginner-friendly Volatility & Trend-Strength Explanations */}
          <div className="grid-2">
            {results.atr && (
              <div className="card">
                <h2 className="card-title" style={{ marginBottom: 8 }}>ATR Volatility Context</h2>
                <p style={{ margin: '0 0 8px', fontSize: 13.5 }}>{results.atr.volatilityObservation}</p>
                <code className="formula-code mono">{results.atr.formula}</code>
                <p className="metric-meta" style={{ margin: 0 }}>{results.atr.explanation}</p>
              </div>
            )}
            {results.adx && (
              <div className="card">
                <h2 className="card-title" style={{ marginBottom: 8 }}>ADX Trend-Strength Context</h2>
                <p style={{ margin: '0 0 8px', fontSize: 13.5 }}>{results.adx.trendStrengthObservation}</p>
                <code className="formula-code mono">{results.adx.formula}</code>
                <p className="metric-meta" style={{ margin: 0 }}>{results.adx.explanation}</p>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
