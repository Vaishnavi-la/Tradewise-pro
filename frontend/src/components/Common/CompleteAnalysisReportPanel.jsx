import React, { useState } from 'react';
import { FileText } from 'lucide-react';
import { fetchCompleteAnalysisReport } from '../../services/api';
import { StatusBadge } from './StatusBadge';
import { ErrorBanner, LoadingState } from './FeedbackStates';
import { formatCurrency, formatNumber, formatPercent } from '../../utils/formatters';

/**
 * Complete 18-Section (A–R) Structured Trade Analysis Report (Section 16).
 */
export function CompleteAnalysisReportPanel({ symbol, exchange, timeframe, currency = 'INR' }) {
  const [capital, setCapital] = useState('100000');
  const [riskPercent, setRiskPercent] = useState('1');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!symbol) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCompleteAnalysisReport(symbol, {
        exchange,
        timeframe,
        capital: Number(capital) || 100000,
        riskPercent: Number(riskPercent) || 1,
      });
      setReport(res.data);
    } catch (err) {
      setReport(null);
      setError(err?.response?.data?.message || 'Unable to generate complete analysis report.');
    } finally {
      setLoading(false);
    }
  };

  const s = report?.sections;

  return (
    <div className="card" style={{ marginTop: 18 }}>
      <div className="card-header">
        <h2 className="card-title">
          <FileText size={16} color="var(--accent-primary)" />
          Complete 18-Section Trade Analysis Report (A–R)
        </h2>
        <StatusBadge status="HISTORICAL" label="Neutral Educational Research" />
      </div>

      <form onSubmit={handleGenerate} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 16 }}>
        <label className="form-field">
          <span>Educational Capital Assumption</span>
          <input type="number" min={100} className="input-sm mono" value={capital} onChange={(e) => setCapital(e.target.value)} />
        </label>
        <label className="form-field">
          <span>Educational Risk % Assumption</span>
          <input type="number" step="0.1" min={0.1} max={10} className="input-sm mono" value={riskPercent} onChange={(e) => setRiskPercent(e.target.value)} />
        </label>
        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? 'Generating Report...' : 'Generate Full A–R Report'}
        </button>
      </form>

      {error && <ErrorBanner message={error} />}
      {loading && <LoadingState message="Running full Java indicator, S/R, risk, and fundamentals pipeline..." />}

      {s && !loading && (
        <div style={{ display: 'grid', gap: 14 }}>
          {/* Section R Highlight */}
          <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-elevated)', borderLeft: '3px solid var(--accent-primary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              <strong>R. Final Educational Summary</strong>
              <StatusBadge
                status={
                  s.R_educationalSummary.label === 'Positive technical observations'
                    ? 'UP'
                    : s.R_educationalSummary.label === 'Negative technical observations'
                      ? 'UNREACHABLE'
                      : 'DELAYED'
                }
                label={s.R_educationalSummary.label}
              />
            </div>
            <ul style={{ margin: '0 0 8px', paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              {s.R_educationalSummary.reasoning.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
            <div className="metric-meta">{s.R_educationalSummary.disclaimer}</div>
          </div>

          <div className="grid-2" style={{ marginBottom: 0 }}>
            <div className="card" style={{ background: 'var(--bg-elevated)' }}>
              <strong>A &amp; B. Company &amp; Market Data Status</strong>
              <div className="metric-meta" style={{ marginTop: 6, lineHeight: 1.6 }}>
                {s.A_companyInformation.companyName} ({s.A_companyInformation.symbol} • {s.A_companyInformation.exchange})<br />
                Last: <span className="mono">{formatCurrency(s.B_marketDataStatus.lastPrice, currency)}</span> • Freshness:{' '}
                <strong>{s.B_marketDataStatus.dataFreshness}</strong> ({s.B_marketDataStatus.dataSource})
              </div>
            </div>

            <div className="card" style={{ background: 'var(--bg-elevated)' }}>
              <strong>C, D &amp; E. Trend, EMA &amp; SMA Analysis</strong>
              <div className="metric-meta" style={{ marginTop: 6, lineHeight: 1.6 }}>
                Alignment: <strong>{s.C_overallPriceTrend.emaAlignment}</strong> • ADX: {s.C_overallPriceTrend.adxStrength}<br />
                EMA20: <span className="mono">{formatCurrency(s.D_emaAnalysis?.periods?.[20]?.latestValue, currency)}</span> |
                EMA50: <span className="mono">{formatCurrency(s.D_emaAnalysis?.periods?.[50]?.latestValue, currency)}</span> |
                SMA50: <span className="mono">{formatCurrency(s.E_smaAnalysis?.sma50?.latestValue, currency)}</span>
              </div>
            </div>

            <div className="card" style={{ background: 'var(--bg-elevated)' }}>
              <strong>F &amp; G. Support/Resistance &amp; Volume</strong>
              <div className="metric-meta" style={{ marginTop: 6, lineHeight: 1.6 }}>
                Nearest Support: <span className="mono">{formatCurrency(s.F_supportAndResistance?.potentialSupportZones?.[0]?.midpoint, currency)}</span> •
                Resistance: <span className="mono">{formatCurrency(s.F_supportAndResistance?.potentialResistanceZones?.[0]?.midpoint, currency)}</span><br />
                Relative Volume: <span className="mono">{formatNumber(s.G_volumeAnalysis?.relativeVolume)}x</span> — {s.G_volumeAnalysis?.priceVolumeObservation || '—'}
              </div>
            </div>

            <div className="card" style={{ background: 'var(--bg-elevated)' }}>
              <strong>H, I &amp; J. RSI, MACD &amp; ATR Volatility</strong>
              <div className="metric-meta" style={{ marginTop: 6, lineHeight: 1.6 }}>
                RSI(14): <span className="mono">{formatNumber(s.H_rsiAnalysis?.latestValue)}</span> ({s.H_rsiAnalysis?.referenceZone || '—'})<br />
                MACD: {s.I_macdAnalysis?.crossoverObservation || '—'} • ATR(14):{' '}
                <span className="mono">{formatCurrency(s.J_atrAndVolatility?.latestAtr, currency)}</span> ({formatPercent(s.J_atrAndVolatility?.latestAtrPercent)})
              </div>
            </div>

            <div className="card" style={{ background: 'var(--bg-elevated)' }}>
              <strong>K, L, M, N &amp; O. Hypothetical Risk &amp; Sizing Plan (SIMULATED)</strong>
              <div className="metric-meta" style={{ marginTop: 6, lineHeight: 1.6 }}>
                Ref Entry: <span className="mono">{formatCurrency(s.K_possibleEntryZones?.referenceEntryPrice, currency)}</span> •
                Stop: <span className="mono">{formatCurrency(s.L_possibleStopLoss?.stopLossPrice, currency)}</span> •
                Target: <span className="mono">{formatCurrency(s.M_possibleTarget?.targetPrice, currency)}</span><br />
                R/R: <span className="mono">{s.N_riskReward?.ratioDisplay || '—'}</span> (BE Win Rate: <span className="mono">{formatNumber(s.N_riskReward?.breakEvenWinRatePercent)}%</span>) •
                Qty: <span className="mono">{formatNumber(s.O_positionSizing?.adjustedQuantity, 0)}</span> shares
              </div>
            </div>

            <div className="card" style={{ background: 'var(--bg-elevated)' }}>
              <strong>P &amp; Q. Fundamentals, Risks &amp; Limitations</strong>
              <div className="metric-meta" style={{ marginTop: 6, lineHeight: 1.6 }}>
                {s.P_fundamentals?.metrics
                  ? `P/E: ${formatNumber(s.P_fundamentals.metrics.peRatio?.value)}x • ROE: ${formatPercent(s.P_fundamentals.metrics.roePercent?.value)} • D/E: ${formatNumber(s.P_fundamentals.metrics.debtToEquity?.value)}x`
                  : s.P_fundamentals?.note || 'Fundamentals not available from current provider.'}
                <ul style={{ margin: '6px 0 0', paddingLeft: 16 }}>
                  {s.Q_risksAndLimitations.slice(0, 3).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
