import React, { useEffect, useMemo, useState } from 'react';
import { Info, Layers, Plus, Trash2 } from 'lucide-react';
import { useSelectedStock } from '../hooks/SelectedStockContext';
import { useStockHistory } from '../hooks/useStockHistory';
import { analyzePivotPoints, analyzeSupportResistance } from '../services/api';
import { CandlestickChart } from '../charts/CandlestickChart';
import { StockHeaderBar } from '../components/Common/StockHeaderBar';
import { ErrorBanner, LoadingState } from '../components/Common/FeedbackStates';
import { StatusBadge } from '../components/Common/StatusBadge';
import { formatCurrency, formatPercent } from '../utils/formatters';

export function SupportResistancePage({ theme = 'dark' }) {
  const { selectedStock, timeframe } = useSelectedStock();
  const { history, candles, loading, error, refresh } = useStockHistory(
    selectedStock?.symbol,
    selectedStock?.exchange,
    timeframe,
    250
  );

  const [swingLookback, setSwingLookback] = useState(3);
  const [tolerancePct, setTolerancePct] = useState(0.75);
  const [showPivotsOnChart, setShowPivotsOnChart] = useState(true);
  const [srData, setSrData] = useState(null);
  const [calcLoading, setCalcLoading] = useState(false);
  const [calcError, setCalcError] = useState(null);

  // Editable copy of detected support & resistance zones so users can manually refine levels
  const [editableZones, setEditableZones] = useState([]);
  const [newZoneType, setNewZoneType] = useState('POTENTIAL_SUPPORT');
  const [newZoneLow, setNewZoneLow] = useState('');
  const [newZoneHigh, setNewZoneHigh] = useState('');

  // Standalone Traditional Pivot Point calculator (backed by Java PivotPointService)
  const [pivotH, setPivotH] = useState('');
  const [pivotL, setPivotL] = useState('');
  const [pivotC, setPivotC] = useState('');
  const [customPivotResult, setCustomPivotResult] = useState(null);
  const [pivotError, setPivotError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (candles.length < (2 * swingLookback) + 1) {
      setSrData(null);
      setEditableZones([]);
      return undefined;
    }

    setCalcLoading(true);
    setCalcError(null);
    analyzeSupportResistance(candles, Number(swingLookback) || 3, Number(tolerancePct) || 0.75)
      .then((res) => {
        if (cancelled) return;
        const d = res.data;
        setSrData(d);
        const combined = [
          ...(d.potentialSupportZones || []).map((z, idx) => ({
            ...z,
            id: `sup-${idx}`,
            manualOverride: false,
          })),
          ...(d.potentialResistanceZones || []).map((z, idx) => ({
            ...z,
            id: `res-${idx}`,
            manualOverride: false,
          })),
        ];
        setEditableZones(combined);
        if (d.pivotPoints) {
          setPivotH(String(d.pivotPoints.previousHigh));
          setPivotL(String(d.pivotPoints.previousLow));
          setPivotC(String(d.pivotPoints.previousClose));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSrData(null);
          setCalcError(err?.response?.data?.message || 'Support/Resistance calculation failed.');
        }
      })
      .finally(() => {
        if (!cancelled) setCalcLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [candles, swingLookback, tolerancePct]);

  const activePivots = customPivotResult || srData?.pivotPoints || null;
  const currency = history?.currency || selectedStock?.currency || 'INR';

  const chartPriceLevels = useMemo(() => {
    const levels = [];
    for (const z of editableZones) {
      const isSup = z.type === 'POTENTIAL_SUPPORT';
      levels.push({
        price: z.midpoint,
        color: isSup ? '#10b981' : '#ef4444',
        lineWidth: z.manualOverride ? 2 : 1,
        dashed: !z.manualOverride,
        title: `${isSup ? 'Pot. Support' : 'Pot. Resistance'}${z.manualOverride ? ' (Edited)' : ''}`,
      });
    }
    if (showPivotsOnChart && activePivots) {
      levels.push({ price: activePivots.pivot, color: '#94a3b8', dashed: true, title: 'Pivot' });
      levels.push({ price: activePivots.r1, color: '#fb7185', dashed: true, title: 'R1' });
      levels.push({ price: activePivots.s1, color: '#34d399', dashed: true, title: 'S1' });
      levels.push({ price: activePivots.r2, color: '#e11d48', dashed: true, title: 'R2' });
      levels.push({ price: activePivots.s2, color: '#059669', dashed: true, title: 'S2' });
    }
    return levels;
  }, [editableZones, showPivotsOnChart, activePivots]);

  const handleZoneEdit = (id, field, rawVal) => {
    const val = Number(rawVal);
    if (!Number.isFinite(val) || val <= 0) return;
    setEditableZones((prev) =>
      prev.map((z) => {
        if (z.id !== id) return z;
        const next = { ...z, [field]: val, manualOverride: true };
        next.midpoint = Number(((next.lowerBound + next.upperBound) / 2).toFixed(4));
        return next;
      })
    );
  };

  const handleAddCustomZone = (e) => {
    e.preventDefault();
    const low = Number(newZoneLow);
    const high = Number(newZoneHigh);
    if (!Number.isFinite(low) || !Number.isFinite(high) || low <= 0 || high < low) return;
    const mid = Number(((low + high) / 2).toFixed(4));
    const current = srData?.currentPrice || mid;
    const dist = current > 0 ? ((mid - current) / current) * 100 : 0;

    setEditableZones((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        type: newZoneType,
        lowerBound: low,
        upperBound: high,
        midpoint: mid,
        touches: 0,
        mostRecentReaction: 'Manual',
        distanceFromCurrentPercent: Number(dist.toFixed(2)),
        significance: 'MANUAL_USER_ZONE',
        potentialBreakoutLevel: false,
        manualOverride: true,
      },
    ]);
    setNewZoneLow('');
    setNewZoneHigh('');
  };

  const handleCustomPivotCalc = async (e) => {
    e.preventDefault();
    setPivotError(null);
    try {
      const res = await analyzePivotPoints(Number(pivotH), Number(pivotL), Number(pivotC));
      setCustomPivotResult(res.data);
    } catch (err) {
      setPivotError(err?.response?.data?.message || 'Unable to compute pivot points.');
    }
  };

  return (
    <div>
      <StockHeaderBar
        title="Support, Resistance & Pivot Points"
        subtitle="Causal swing-point detection, clustered potential zones, trendlines, EMA reactions, and traditional pivot levels."
        history={history}
        loading={loading || calcLoading}
        onRefresh={refresh}
        extraControls={
          selectedStock ? (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <label className="metric-meta">
                Swing Lookback:{' '}
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={swingLookback}
                  onChange={(e) => setSwingLookback(Number(e.target.value))}
                  className="input-sm mono"
                  style={{ width: 60 }}
                />
              </label>
              <label className="metric-meta">
                Zone Tolerance %:{' '}
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={5}
                  value={tolerancePct}
                  onChange={(e) => setTolerancePct(Number(e.target.value))}
                  className="input-sm mono"
                  style={{ width: 68 }}
                />
              </label>
              <button
                type="button"
                className={showPivotsOnChart ? 'btn-primary' : 'icon-btn'}
                onClick={() => setShowPivotsOnChart((v) => !v)}
              >
                Chart Pivots
              </button>
            </div>
          ) : null
        }
      />

      {(error || calcError) && <ErrorBanner message={error || calcError} onRetry={refresh} />}

      {selectedStock && (loading || calcLoading) && (
        <LoadingState message="Detecting swing highs/lows, horizontal zones, trendlines, and pivots in Java..." />
      )}

      {selectedStock && srData && !loading && !calcLoading && (
        <>
          {/* Confirmation Delay & Zone Nature Callout */}
          <div className="card" style={{ marginBottom: 18, borderLeft: '3px solid var(--accent-primary)' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <Info size={18} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
                <strong style={{ color: 'var(--text-primary)' }}>Confirmation Delay &amp; Potential Zones:</strong>{' '}
                {srData.confirmationDelayExplanation} {srData.disclaimer}
              </div>
            </div>
          </div>

          {/* Chart with S/R & Pivot overlays */}
          <div className="card" style={{ marginBottom: 18, padding: 12 }}>
            <CandlestickChart
              candles={candles}
              timeframe={timeframe}
              theme={theme}
              height={400}
              showVolume={false}
              priceLevels={chartPriceLevels}
            />
          </div>

          {/* Editable Potential Support & Resistance Zones */}
          <div className="card" style={{ marginBottom: 18 }}>
            <div className="card-header">
              <h2 className="card-title">
                <Layers size={16} color="var(--accent-primary)" />
                Potential Support &amp; Resistance Zones (Editable)
              </h2>
              <StatusBadge status="HISTORICAL" label={`${editableZones.length} Zones`} />
            </div>

            <form onSubmit={handleAddCustomZone} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              <select
                className="input-sm"
                value={newZoneType}
                onChange={(e) => setNewZoneType(e.target.value)}
              >
                <option value="POTENTIAL_SUPPORT">Potential Support</option>
                <option value="POTENTIAL_RESISTANCE">Potential Resistance</option>
              </select>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                placeholder="Lower Bound"
                value={newZoneLow}
                onChange={(e) => setNewZoneLow(e.target.value)}
                required
              />
              <input
                type="number"
                step="any"
                className="input-sm mono"
                placeholder="Upper Bound"
                value={newZoneHigh}
                onChange={(e) => setNewZoneHigh(e.target.value)}
                required
              />
              <button type="submit" className="btn-primary">
                <Plus size={14} /> Add Manual Zone
              </button>
            </form>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Lower Bound</th>
                    <th>Upper Bound</th>
                    <th>Touches</th>
                    <th>Distance</th>
                    <th>Significance</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {editableZones.map((z) => (
                    <tr key={z.id}>
                      <td>
                        <StatusBadge
                          status={z.type === 'POTENTIAL_SUPPORT' ? 'UP' : 'UNREACHABLE'}
                          label={z.type === 'POTENTIAL_SUPPORT' ? 'Potential Support' : 'Potential Resistance'}
                        />
                        {z.potentialBreakoutLevel && (
                          <span style={{ marginLeft: 6 }}>
                            <StatusBadge status="DELAYED" label="Breakout Watch" />
                          </span>
                        )}
                      </td>
                      <td>
                        <input
                          type="number"
                          step="any"
                          className="input-sm mono"
                          style={{ width: 105 }}
                          value={z.lowerBound}
                          onChange={(e) => handleZoneEdit(z.id, 'lowerBound', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="any"
                          className="input-sm mono"
                          style={{ width: 105 }}
                          value={z.upperBound}
                          onChange={(e) => handleZoneEdit(z.id, 'upperBound', e.target.value)}
                        />
                      </td>
                      <td className="mono">{z.touches}</td>
                      <td className="mono">{formatPercent(z.distanceFromCurrentPercent)}</td>
                      <td className="metric-meta">{z.significance}</td>
                      <td>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label="Delete zone"
                          onClick={() => setEditableZones((prev) => prev.filter((item) => item.id !== z.id))}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Trendlines & Moving Average Reactions */}
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Trendline Observations</h2>
              </div>
              <div style={{ display: 'grid', gap: 12, fontSize: 13 }}>
                <div>
                  <strong style={{ color: 'var(--bullish)' }}>Potential Rising Support Trendline:</strong>
                  {srData.trendlineSupport ? (
                    <div className="metric-meta" style={{ marginTop: 4 }}>
                      {srData.trendlineSupport.startTimestamp} ({formatCurrency(srData.trendlineSupport.startPrice, currency)}) →{' '}
                      {srData.trendlineSupport.endTimestamp} ({formatCurrency(srData.trendlineSupport.endPrice, currency)}) • Projected:{' '}
                      <strong className="mono">{formatCurrency(srData.trendlineSupport.projectedCurrentValue, currency)}</strong>
                    </div>
                  ) : (
                    <div className="metric-meta">No rising higher-low pair detected in current window.</div>
                  )}
                </div>

                <div>
                  <strong style={{ color: 'var(--bearish)' }}>Potential Declining Resistance Trendline:</strong>
                  {srData.trendlineResistance ? (
                    <div className="metric-meta" style={{ marginTop: 4 }}>
                      {srData.trendlineResistance.startTimestamp} ({formatCurrency(srData.trendlineResistance.startPrice, currency)}) →{' '}
                      {srData.trendlineResistance.endTimestamp} ({formatCurrency(srData.trendlineResistance.endPrice, currency)}) • Projected:{' '}
                      <strong className="mono">{formatCurrency(srData.trendlineResistance.projectedCurrentValue, currency)}</strong>
                    </div>
                  ) : (
                    <div className="metric-meta">No declining lower-high pair detected in current window.</div>
                  )}
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Moving Average Support / Resistance Reactions</h2>
              </div>
              {srData.movingAverageLevels?.length > 0 ? (
                <div style={{ display: 'grid', gap: 10 }}>
                  {srData.movingAverageLevels.map((ma) => (
                    <div
                      key={ma.indicator}
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: 'var(--bg-elevated)',
                        fontSize: 13,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <strong className="mono">{ma.indicator}</strong>
                        <span className="mono">
                          {formatCurrency(ma.currentLevel, currency)} ({ma.historicalTouches} touches)
                        </span>
                      </div>
                      <div className="metric-meta">{ma.observation}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="metric-meta">Load at least 20 candles to inspect EMA reaction areas.</p>
              )}
            </div>
          </div>
        </>
      )}

      {/* Traditional Pivot Point Calculator (works standalone or synced with selected stock) */}
      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-header">
          <h2 className="card-title">Traditional Pivot Points Calculator (Java PivotPointService)</h2>
          <StatusBadge status="HISTORICAL" label="Floor Pivots" />
        </div>
        <form onSubmit={handleCustomPivotCalc} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <input
            type="number"
            step="any"
            className="input-sm mono"
            placeholder="Previous High"
            value={pivotH}
            onChange={(e) => setPivotH(e.target.value)}
            required
          />
          <input
            type="number"
            step="any"
            className="input-sm mono"
            placeholder="Previous Low"
            value={pivotL}
            onChange={(e) => setPivotL(e.target.value)}
            required
          />
          <input
            type="number"
            step="any"
            className="input-sm mono"
            placeholder="Previous Close"
            value={pivotC}
            onChange={(e) => setPivotC(e.target.value)}
            required
          />
          <button type="submit" className="btn-primary">
            Calculate Pivots
          </button>
        </form>
        {pivotError && <p style={{ color: 'var(--bearish)', fontSize: 13 }}>{pivotError}</p>}

        {activePivots && (
          <>
            <div className="grid-4" style={{ marginBottom: 12 }}>
              <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                <div className="metric-meta">R2 / R1 (Resistance)</div>
                <div className="mono" style={{ color: 'var(--bearish)', fontWeight: 600, marginTop: 4 }}>
                  R2: {formatCurrency(activePivots.r2, currency)}
                </div>
                <div className="mono" style={{ color: 'var(--bearish)', fontWeight: 600 }}>
                  R1: {formatCurrency(activePivots.r1, currency)}
                </div>
              </div>
              <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                <div className="metric-meta">Central Pivot (P)</div>
                <div className="metric-value mono">{formatCurrency(activePivots.pivot, currency)}</div>
              </div>
              <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                <div className="metric-meta">S1 / S2 (Support)</div>
                <div className="mono" style={{ color: 'var(--bullish)', fontWeight: 600, marginTop: 4 }}>
                  S1: {formatCurrency(activePivots.s1, currency)}
                </div>
                <div className="mono" style={{ color: 'var(--bullish)', fontWeight: 600 }}>
                  S2: {formatCurrency(activePivots.s2, currency)}
                </div>
              </div>
              <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                <div className="metric-meta">Prior Session H / L / C</div>
                <div className="mono" style={{ fontSize: 12.5, marginTop: 4 }}>
                  H: {formatCurrency(activePivots.previousHigh, currency)}
                  <br />
                  L: {formatCurrency(activePivots.previousLow, currency)}
                  <br />
                  C: {formatCurrency(activePivots.previousClose, currency)}
                </div>
              </div>
            </div>
            <code className="formula-code mono">{activePivots.formula}</code>
            <p className="metric-meta" style={{ margin: 0 }}>
              {activePivots.explanation}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
