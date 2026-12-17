import React, { useState } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { calcStopLoss } from '../services/api';
import { StatusBadge } from '../components/Common/StatusBadge';
import { ErrorBanner } from '../components/Common/FeedbackStates';
import { formatCurrency, formatPercent } from '../utils/formatters';

export function StopLossCalculatorPage() {
  const [form, setForm] = useState({
    direction: 'LONG',
    method: 'ATR_BASED',
    entryPrice: '200',
    fixedPercent: '5',
    supportOrResistanceLevel: '192',
    bufferPercent: '0.5',
    atr: '5',
    atrMultiplier: '2',
    manualStopLoss: '190',
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await calcStopLoss({
        direction: form.direction,
        method: form.method,
        entryPrice: Number(form.entryPrice),
        fixedPercent: Number(form.fixedPercent),
        supportOrResistanceLevel: Number(form.supportOrResistanceLevel),
        bufferPercent: Number(form.bufferPercent),
        atr: Number(form.atr),
        atrMultiplier: Number(form.atrMultiplier),
        manualStopLoss: Number(form.manualStopLoss),
      });
      setResult(res.data);
    } catch (err) {
      setResult(null);
      setError(err?.response?.data?.message || 'Stop-loss calculation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Stop-Loss Calculator</h1>
          <p className="page-subtitle">
            Calculate fixed %, support/resistance-based, ATR-based, or manual stop-loss placement
            for Long or Short scenarios via Java StopLossService.
          </p>
        </div>
        <StatusBadge status="SIMULATED" label="SIMULATED SCENARIO" />
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="grid-2">
        <form className="card" onSubmit={handleSubmit}>
          <div className="card-header">
            <h2 className="card-title">
              <ShieldAlert size={16} color="var(--bearish)" />
              Stop-Loss Inputs
            </h2>
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span>Trade Direction</span>
              <select
                className="input-sm"
                value={form.direction}
                onChange={(e) => setForm({ ...form, direction: e.target.value })}
              >
                <option value="LONG">Long (Buy)</option>
                <option value="SHORT">Short (Sell)</option>
              </select>
            </label>

            <label className="form-field">
              <span>Stop Method</span>
              <select
                className="input-sm"
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value })}
              >
                <option value="FIXED_PERCENT">Fixed Percentage</option>
                <option value="SUPPORT_BASED">Support / Resistance Based</option>
                <option value="ATR_BASED">ATR Volatility Based</option>
                <option value="MANUAL">Manual Price</option>
              </select>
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

            {form.method === 'FIXED_PERCENT' && (
              <label className="form-field">
                <span>Fixed Stop Distance (%)</span>
                <input
                  type="number"
                  step="0.1"
                  className="input-sm mono"
                  value={form.fixedPercent}
                  onChange={(e) => setForm({ ...form, fixedPercent: e.target.value })}
                  required
                />
              </label>
            )}

            {form.method === 'SUPPORT_BASED' && (
              <>
                <label className="form-field">
                  <span>{form.direction === 'LONG' ? 'Support Level' : 'Resistance Level'}</span>
                  <input
                    type="number"
                    step="any"
                    className="input-sm mono"
                    value={form.supportOrResistanceLevel}
                    onChange={(e) => setForm({ ...form, supportOrResistanceLevel: e.target.value })}
                    required
                  />
                </label>
                <label className="form-field">
                  <span>Buffer Beyond Zone (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    className="input-sm mono"
                    value={form.bufferPercent}
                    onChange={(e) => setForm({ ...form, bufferPercent: e.target.value })}
                  />
                </label>
              </>
            )}

            {form.method === 'ATR_BASED' && (
              <>
                <label className="form-field">
                  <span>Current ATR Value</span>
                  <input
                    type="number"
                    step="any"
                    className="input-sm mono"
                    value={form.atr}
                    onChange={(e) => setForm({ ...form, atr: e.target.value })}
                    required
                  />
                </label>
                <label className="form-field">
                  <span>ATR Multiplier (e.g. 1.5 or 2.0)</span>
                  <input
                    type="number"
                    step="0.1"
                    className="input-sm mono"
                    value={form.atrMultiplier}
                    onChange={(e) => setForm({ ...form, atrMultiplier: e.target.value })}
                    required
                  />
                </label>
              </>
            )}

            {form.method === 'MANUAL' && (
              <label className="form-field">
                <span>Manual Stop-Loss Price</span>
                <input
                  type="number"
                  step="any"
                  className="input-sm mono"
                  value={form.manualStopLoss}
                  onChange={(e) => setForm({ ...form, manualStopLoss: e.target.value })}
                  required
                />
              </label>
            )}
          </div>

          <button type="submit" className="btn-primary" style={{ marginTop: 16 }} disabled={loading}>
            {loading ? 'Calculating in Java...' : 'Calculate Stop-Loss'}
          </button>
        </form>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Stop-Loss Breakdown</h2>
          </div>

          {!result ? (
            <p className="metric-meta">
              Choose a stop method and submit to calculate stop price, risk per share, distance %,
              and placement reasoning.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Stop-Loss Price</div>
                  <div className="metric-value mono" style={{ color: 'var(--bearish)' }}>
                    {formatCurrency(result.stopLossPrice)}
                  </div>
                </div>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Risk Per Share / Distance</div>
                  <div className="metric-value mono">{formatCurrency(result.riskPerShare)}</div>
                  <div className="metric-meta mono">{formatPercent(-Number(result.distancePercent))} from entry</div>
                </div>
              </div>

              <div className="metric-meta">
                <strong>Placement Rationale:</strong> {result.reasonForPlacement}
              </div>

              <code className="formula-code mono" style={{ margin: 0 }}>
                {result.formula}
              </code>

              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  padding: 12,
                  borderRadius: 8,
                  background: 'var(--warning-soft)',
                  fontSize: 12.5,
                  lineHeight: 1.5,
                }}
              >
                <AlertTriangle size={16} color="var(--warning)" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{result.gapAndSlippageWarning}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
