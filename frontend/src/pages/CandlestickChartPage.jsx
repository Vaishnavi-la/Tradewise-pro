import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useSelectedStock } from '../hooks/SelectedStockContext';
import { useStockHistory } from '../hooks/useStockHistory';
import {
  analyzeEma,
  analyzeSma,
  analyzeSupportResistance,
} from '../services/api';
import { CandlestickChart } from '../charts/CandlestickChart';
import { StockHeaderBar } from '../components/Common/StockHeaderBar';
import { ErrorBanner, LoadingState } from '../components/Common/FeedbackStates';
import { StatusBadge } from '../components/Common/StatusBadge';
import { filterCandlesByDateRange } from '../utils/chartUtils';
import { formatCurrency, formatNumber } from '../utils/formatters';

export function CandlestickChartPage({ theme = 'dark' }) {
  const { selectedStock, timeframe } = useSelectedStock();
  const { history, candles, loading, error, refresh } = useStockHistory(
    selectedStock?.symbol,
    selectedStock?.exchange,
    timeframe,
    250
  );

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [showVolume, setShowVolume] = useState(true);
  const [showEma20, setShowEma20] = useState(true);
  const [showEma50, setShowEma50] = useState(true);
  const [showSma20, setShowSma20] = useState(false);
  const [showSma50, setShowSma50] = useState(false);
  const [showSrZones, setShowSrZones] = useState(true);
  const [showPivots, setShowPivots] = useState(false);

  const [emaData, setEmaData] = useState(null);
  const [sma20Data, setSma20Data] = useState(null);
  const [sma50Data, setSma50Data] = useState(null);
  const [srData, setSrData] = useState(null);
  const [hoveredCandle, setHoveredCandle] = useState(null);

  // Manually adjustable horizontal price levels
  const [manualLevels, setManualLevels] = useState([]);
  const [newLabel, setNewLabel] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newColor, setNewColor] = useState('#a855f7');

  const visibleCandles = useMemo(
    () => filterCandlesByDateRange(candles, fromDate, toDate),
    [candles, fromDate, toDate]
  );

  useEffect(() => {
    let cancelled = false;
    if (visibleCandles.length < 20) {
      setEmaData(null);
      setSma20Data(null);
      setSma50Data(null);
      setSrData(null);
      return undefined;
    }

    Promise.allSettled([
      analyzeEma(visibleCandles, [20, 50]),
      analyzeSma(visibleCandles, 20),
      visibleCandles.length >= 50 ? analyzeSma(visibleCandles, 50) : Promise.reject(),
      analyzeSupportResistance(visibleCandles, 3),
    ]).then(([emaRes, s20Res, s50Res, srRes]) => {
      if (cancelled) return;
      setEmaData(emaRes.status === 'fulfilled' ? emaRes.value.data : null);
      setSma20Data(s20Res.status === 'fulfilled' ? s20Res.value.data : null);
      setSma50Data(s50Res.status === 'fulfilled' ? s50Res.value.data : null);
      setSrData(srRes.status === 'fulfilled' ? srRes.value.data : null);
    });

    return () => {
      cancelled = true;
    };
  }, [visibleCandles]);

  const overlays = useMemo(() => {
    const list = [];
    if (showEma20 && emaData?.periods?.[20]?.series) {
      list.push({ label: 'EMA 20', color: '#38bdf8', series: emaData.periods[20].series });
    }
    if (showEma50 && emaData?.periods?.[50]?.series) {
      list.push({ label: 'EMA 50', color: '#f59e0b', series: emaData.periods[50].series });
    }
    if (showSma20 && sma20Data?.series) {
      list.push({ label: 'SMA 20', color: '#22c55e', dashed: true, series: sma20Data.series });
    }
    if (showSma50 && sma50Data?.series) {
      list.push({ label: 'SMA 50', color: '#f43f5e', dashed: true, series: sma50Data.series });
    }
    return list;
  }, [showEma20, showEma50, showSma20, showSma50, emaData, sma20Data, sma50Data]);

  const priceLevels = useMemo(() => {
    const levels = [];
    if (showSrZones && srData) {
      (srData.potentialSupportZones || []).slice(0, 3).forEach((z, idx) => {
        levels.push({
          price: z.midpoint,
          color: '#10b981',
          dashed: true,
          title: `Pot. Support ${idx + 1} (${z.touches}t)`,
        });
      });
      (srData.potentialResistanceZones || []).slice(0, 3).forEach((z, idx) => {
        levels.push({
          price: z.midpoint,
          color: '#ef4444',
          dashed: true,
          title: `Pot. Resistance ${idx + 1} (${z.touches}t)`,
        });
      });
    }
    if (showPivots && srData?.pivotPoints) {
      const p = srData.pivotPoints;
      levels.push({ price: p.pivot, color: '#94a3b8', dashed: true, title: 'Pivot (P)' });
      levels.push({ price: p.r1, color: '#fb7185', dashed: true, title: 'R1' });
      levels.push({ price: p.s1, color: '#34d399', dashed: true, title: 'S1' });
      levels.push({ price: p.r2, color: '#e11d48', dashed: true, title: 'R2' });
      levels.push({ price: p.s2, color: '#059669', dashed: true, title: 'S2' });
    }
    for (const m of manualLevels) {
      levels.push({
        price: m.price,
        color: m.color,
        lineWidth: 2,
        dashed: false,
        title: m.label,
      });
    }
    return levels;
  }, [showSrZones, showPivots, srData, manualLevels]);

  const handleAddLevel = (e) => {
    e.preventDefault();
    const numeric = Number(newPrice);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    setManualLevels((prev) => [
      ...prev,
      {
        id: Date.now(),
        label: newLabel.trim() || `Manual Level ${prev.length + 1}`,
        price: numeric,
        color: newColor,
      },
    ]);
    setNewLabel('');
    setNewPrice('');
  };

  const handleUpdateLevelPrice = (id, value) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    setManualLevels((prev) => prev.map((l) => (l.id === id ? { ...l, price: numeric } : l)));
  };

  if (!selectedStock) {
    return (
      <StockHeaderBar
        title="Candlestick Chart"
        subtitle="Interactive TradingView Lightweight Charts with OHLC hover anatomy, overlays, S/R zones, pivots, and manual price lines."
      />
    );
  }

  const currency = history?.currency || selectedStock.currency || 'INR';

  return (
    <div>
      <StockHeaderBar
        title="Candlestick Chart"
        subtitle="Zoom, pan, inspect candle OHLC & wick anatomy, toggle Java overlays, and draw manual price levels."
        history={history}
        loading={loading}
        onRefresh={refresh}
      />

      {error && <ErrorBanner message={error} onRetry={refresh} />}

      {loading ? (
        <LoadingState message={`Loading ${selectedStock.symbol} (${timeframe}) OHLCV candles...`} />
      ) : visibleCandles.length > 0 ? (
        <>
          {/* Overlay & Date Filter Toolbar */}
          <div className="card" style={{ marginBottom: 16, padding: '12px 16px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[
                  ['Volume', showVolume, setShowVolume],
                  ['EMA 20', showEma20, setShowEma20],
                  ['EMA 50', showEma50, setShowEma50],
                  ['SMA 20', showSma20, setShowSma20],
                  ['SMA 50', showSma50, setShowSma50],
                  ['S/R Zones', showSrZones, setShowSrZones],
                  ['Pivot Points', showPivots, setShowPivots],
                ].map(([label, active, setter]) => (
                  <button
                    key={label}
                    type="button"
                    className={active ? 'btn-primary' : 'icon-btn'}
                    onClick={() => setter((v) => !v)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5 }}>
                <label className="metric-meta">
                  From:{' '}
                  <input
                    type="date"
                    className="input-sm"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                  />
                </label>
                <label className="metric-meta">
                  To:{' '}
                  <input
                    type="date"
                    className="input-sm"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                  />
                </label>
                {(fromDate || toDate) && (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => {
                      setFromDate('');
                      setToDate('');
                    }}
                  >
                    Reset Dates
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Live OHLC + Candlestick Anatomy Crosshair HUD */}
          {hoveredCandle && (
            <div className="card" style={{ marginBottom: 16, padding: '12px 16px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', fontSize: 13 }}>
                <span className="mono" style={{ fontWeight: 600 }}>
                  {hoveredCandle.timestamp}
                </span>
                <StatusBadge
                  status={hoveredCandle.sentiment === 'BULLISH' ? 'UP' : hoveredCandle.sentiment === 'BEARISH' ? 'UNREACHABLE' : 'SIMULATED'}
                  label={hoveredCandle.sentiment}
                />
                <span className="mono">O: {formatCurrency(hoveredCandle.open, currency)}</span>
                <span className="mono">H: {formatCurrency(hoveredCandle.high, currency)}</span>
                <span className="mono">L: {formatCurrency(hoveredCandle.low, currency)}</span>
                <span className="mono">C: {formatCurrency(hoveredCandle.close, currency)}</span>
                <span className="mono">Vol: {formatNumber(hoveredCandle.volume, 0)}</span>
                <span className="mono" style={{ color: 'var(--accent-primary)' }}>
                  Range: {formatNumber(hoveredCandle.range)} | Body: {formatNumber(hoveredCandle.body)} | Upper Wick:{' '}
                  {formatNumber(hoveredCandle.upperWick)} | Lower Wick: {formatNumber(hoveredCandle.lowerWick)}
                </span>
              </div>
            </div>
          )}

          {/* Chart Canvas */}
          <div className="card" style={{ marginBottom: 18, padding: 12 }}>
            <CandlestickChart
              candles={visibleCandles}
              timeframe={timeframe}
              theme={theme}
              height={460}
              showVolume={showVolume}
              overlays={overlays}
              priceLevels={priceLevels}
              onHoverCandle={setHoveredCandle}
            />
          </div>

          {/* Manual Adjustable Price Levels & Candle Formula Reference */}
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Manually Adjustable Price Levels</h2>
              </div>
              <form onSubmit={handleAddLevel} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                <input
                  type="text"
                  className="input-sm"
                  placeholder="Label (e.g. Watch Support)"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  style={{ flex: 1, minWidth: 140 }}
                />
                <input
                  type="number"
                  step="any"
                  className="input-sm mono"
                  placeholder="Price"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  style={{ width: 110 }}
                  required
                />
                <input
                  type="color"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  aria-label="Line color"
                  style={{ width: 38, height: 34, border: 'none', background: 'transparent' }}
                />
                <button type="submit" className="btn-primary">
                  <Plus size={14} /> Add Level
                </button>
              </form>

              {manualLevels.length === 0 ? (
                <p className="metric-meta" style={{ margin: 0 }}>
                  Add custom horizontal lines to mark your own support, resistance, or alert zones
                  directly on the chart.
                </p>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {manualLevels.map((lvl) => (
                    <div
                      key={lvl.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '6px 10px',
                        background: 'var(--bg-elevated)',
                        borderRadius: 8,
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            background: lvl.color,
                            display: 'inline-block',
                          }}
                        />
                        {lvl.label}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input
                          type="number"
                          step="any"
                          className="input-sm mono"
                          style={{ width: 110 }}
                          value={lvl.price}
                          onChange={(e) => handleUpdateLevelPrice(lvl.id, e.target.value)}
                        />
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label="Remove level"
                          onClick={() =>
                            setManualLevels((prev) => prev.filter((item) => item.id !== lvl.id))
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Candlestick Anatomy Formulas</h2>
              </div>
              <code className="formula-code mono">
                Range = High - Low{'\n'}
                Body = |Close - Open|{'\n'}
                Upper Wick = High - max(Open, Close){'\n'}
                Lower Wick = min(Open, Close) - Low
              </code>
              <p className="metric-meta" style={{ margin: 0, lineHeight: 1.55 }}>
                Hover any candle above to inspect its exact OHLC values, body size, and wick
                lengths. Use mouse wheel to zoom and click-drag to pan across sessions.
              </p>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
