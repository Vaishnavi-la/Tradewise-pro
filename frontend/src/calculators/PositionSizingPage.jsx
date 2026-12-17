import React, { useState } from 'react';
import { AlertTriangle, Scale } from 'lucide-react';
import { calcPositionSize } from '../services/api';
import { StatusBadge } from '../components/Common/StatusBadge';
import { ErrorBanner } from '../components/Common/FeedbackStates';
import { formatCurrency, formatNumber, formatPercent } from '../utils/formatters';

export function PositionSizingPage() {
  const [form, setForm] = useState({
    accountCapital: '100000',
    riskPercent: '1',
    entryPrice: '200',
    stopLossPrice: '190',
    estimatedTransactionCosts: '50',
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await calcPositionSize({
        accountCapital: Number(form.accountCapital),
        riskPercent: Number(form.riskPercent),
        entryPrice: Number(form.entryPrice),
        stopLossPrice: Number(form.stopLossPrice),
        estimatedTransactionCosts: Number(form.estimatedTransactionCosts || 0),
      });
      setResult(res.data);
    } catch (err) {
      setResult(null);
      setError(err?.response?.data?.message || 'Position sizing calculation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Position Sizing Calculator</h1>
          <p className="page-subtitle">
            Calculate whole-share quantity, capital utilization, affordability caps, and risk
            warnings via Java PositionSizingService.
          </p>
        </div>
        <StatusBadge status="SIMULATED" label="SIMULATED SCENARIO" />
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="grid-2">
        <form className="card" onSubmit={handleSubmit}>
          <div className="card-header">
            <h2 className="card-title">
              <Scale size={16} color="var(--accent-primary)" />
              Capital &amp; Risk Inputs
            </h2>
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span>Account Capital</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.accountCapital}
                onChange={(e) => setForm({ ...form, accountCapital: e.target.value })}
                required
              />
            </label>

            <label className="form-field">
              <span>Chosen Risk % of Capital</span>
              <input
                type="number"
                step="0.1"
                className="input-sm mono"
                value={form.riskPercent}
                onChange={(e) => setForm({ ...form, riskPercent: e.target.value })}
                required
              />
            </label>

            <label className="form-field">
              <span>Hypothetical Entry Price</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.entryPrice}
                onChange={(e) => setForm({ ...form, entryPrice: e.target.value })}
                required
              />
            </label>

            <label className="form-field">
              <span>Hypothetical Stop-Loss Price</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.stopLossPrice}
                onChange={(e) => setForm({ ...form, stopLossPrice: e.target.value })}
                required
              />
            </label>

            <label className="form-field">
              <span>Estimated Round-Trip Costs</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.estimatedTransactionCosts}
                onChange={(e) => setForm({ ...form, estimatedTransactionCosts: e.target.value })}
              />
            </label>
          </div>

          <p className="metric-meta" style={{ marginTop: 12 }}>
            No specific risk percentage is assumed suitable for every individual. Adjust your risk %
            according to your own educational scenario and risk tolerance.
          </p>

          <button type="submit" className="btn-primary" style={{ marginTop: 8 }} disabled={loading}>
            {loading ? 'Calculating in Java...' : 'Calculate Position Size'}
          </button>
        </form>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Calculated Whole-Share Allocation</h2>
            {result?.affordabilityCapApplied && (
              <StatusBadge status="DELAYED" label="Affordability Cap Applied" />
            )}
          </div>

          {!result ? (
            <p className="metric-meta">
              Enter account capital, chosen risk %, entry, and stop-loss to compute whole-share
              quantity and capital utilization.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Adjusted Whole-Share Quantity</div>
                  <div className="metric-value mono" style={{ color: 'var(--accent-primary)' }}>
                    {formatNumber(result.adjustedQuantity, 0)} shares
                  </div>
                  <div className="metric-meta mono">
                    Risk-based raw qty: {formatNumber(result.riskBasedQuantity, 0)}
                  </div>
                </div>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Investment Value</div>
                  <div className="metric-value mono">{formatCurrency(result.investmentValue)}</div>
                  <div className="metric-meta mono">
                    Utilization: {formatPercent(result.capitalUtilizationPercent)}
                  </div>
                </div>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Planned Risk (incl. costs)</div>
                  <div className="metric-value mono" style={{ color: 'var(--bearish)' }}>
                    {formatCurrency(result.plannedRiskAmount)}
                  </div>
                  <div className="metric-meta mono">
                    Risk/Share: {formatCurrency(result.riskPerShare)}
                  </div>
                </div>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Remaining Capital</div>
                  <div className="metric-value mono">{formatCurrency(result.remainingCapital)}</div>
                  <div className="metric-meta mono">
                    Risk Budget: {formatCurrency(result.riskBudget)}
                  </div>
                </div>
              </div>

              <code className="formula-code mono" style={{ margin: 0 }}>
                {result.formula}
              </code>

              {result.warnings?.length > 0 && (
                <div style={{ display: 'grid', gap: 8 }}>
                  {result.warnings.map((w, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        gap: 8,
                        padding: '9px 12px',
                        borderRadius: 8,
                        background: 'var(--warning-soft)',
                        fontSize: 12.5,
                        lineHeight: 1.45,
                      }}
                    >
                      <AlertTriangle size={15} color="var(--warning)" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
