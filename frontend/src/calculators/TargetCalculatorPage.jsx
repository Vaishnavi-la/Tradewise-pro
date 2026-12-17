import React, { useState } from 'react';
import { Target } from 'lucide-react';
import { calcTarget } from '../services/api';
import { StatusBadge } from '../components/Common/StatusBadge';
import { ErrorBanner } from '../components/Common/FeedbackStates';
import { formatCurrency, formatNumber, formatPercent } from '../utils/formatters';

export function TargetCalculatorPage() {
  const [form, setForm] = useState({
    direction: 'LONG',
    method: 'RISK_REWARD',
    entryPrice: '200',
    stopLossPrice: '190',
    fixedPercent: '10',
    rewardMultiple: '2',
    resistanceOrSupportLevel: '225',
    atr: '5',
    atrMultiplier: '3',
    manualTarget: '220',
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await calcTarget({
        direction: form.direction,
        method: form.method,
        entryPrice: Number(form.entryPrice),
        stopLossPrice: form.stopLossPrice ? Number(form.stopLossPrice) : null,
        fixedPercent: Number(form.fixedPercent),
        rewardMultiple: Number(form.rewardMultiple),
        resistanceOrSupportLevel: Number(form.resistanceOrSupportLevel),
        atr: Number(form.atr),
        atrMultiplier: Number(form.atrMultiplier),
        manualTarget: Number(form.manualTarget),
      });
      setResult(res.data);
    } catch (err) {
      setResult(null);
      setError(err?.response?.data?.message || 'Target price calculation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Target Price Calculator</h1>
          <p className="page-subtitle">
            Calculate fixed %, Risk/Reward multiple, resistance-based, ATR-based, or manual targets
            via Java TargetPriceService.
          </p>
        </div>
        <StatusBadge status="SIMULATED" label="SIMULATED SCENARIO" />
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="grid-2">
        <form className="card" onSubmit={handleSubmit}>
          <div className="card-header">
            <h2 className="card-title">
              <Target size={16} color="var(--bullish)" />
              Target Inputs
            </h2>
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span>Direction</span>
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
              <span>Target Method</span>
              <select
                className="input-sm"
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value })}
              >
                <option value="RISK_REWARD">Risk/Reward Multiple (R)</option>
                <option value="FIXED_PERCENT">Fixed Percentage</option>
                <option value="RESISTANCE_BASED">Resistance / Support Zone</option>
                <option value="ATR_BASED">ATR Multiple</option>
                <option value="MANUAL">Manual Target</option>
              </select>
            </label>

            <label className="form-field">
              <span>Entry Price</span>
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
              <span>Stop-Loss Price (for R/R)</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.stopLossPrice}
                onChange={(e) => setForm({ ...form, stopLossPrice: e.target.value })}
                required={form.method === 'RISK_REWARD'}
              />
            </label>

            {form.method === 'RISK_REWARD' && (
              <label className="form-field">
                <span>Reward Multiple (e.g. 2 for 2R)</span>
                <input
                  type="number"
                  step="0.1"
                  className="input-sm mono"
                  value={form.rewardMultiple}
                  onChange={(e) => setForm({ ...form, rewardMultiple: e.target.value })}
                  required
                />
              </label>
            )}

            {form.method === 'FIXED_PERCENT' && (
              <label className="form-field">
                <span>Target Gain (%)</span>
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

            {form.method === 'RESISTANCE_BASED' && (
              <label className="form-field">
                <span>{form.direction === 'LONG' ? 'Resistance Zone' : 'Support Zone'}</span>
                <input
                  type="number"
                  step="any"
                  className="input-sm mono"
                  value={form.resistanceOrSupportLevel}
                  onChange={(e) => setForm({ ...form, resistanceOrSupportLevel: e.target.value })}
                  required
                />
              </label>
            )}

            {form.method === 'ATR_BASED' && (
              <>
                <label className="form-field">
                  <span>ATR Value</span>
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
                  <span>ATR Multiplier</span>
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
                <span>Manual Target Price</span>
                <input
                  type="number"
                  step="any"
                  className="input-sm mono"
                  value={form.manualTarget}
                  onChange={(e) => setForm({ ...form, manualTarget: e.target.value })}
                  required
                />
              </label>
            )}
          </div>

          <button type="submit" className="btn-primary" style={{ marginTop: 16 }} disabled={loading}>
            {loading ? 'Calculating in Java...' : 'Calculate Target Price'}
          </button>
        </form>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Target Projection</h2>
          </div>

          {!result ? (
            <p className="metric-meta">
              Configure target inputs to compute hypothetical target price, potential reward per
              share, distance %, and implied Risk/Reward ratio.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Calculated Target Price</div>
                  <div className="metric-value mono" style={{ color: 'var(--bullish)' }}>
                    {formatCurrency(result.targetPrice)}
                  </div>
                </div>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Potential Reward / Share</div>
                  <div className="metric-value mono">{formatCurrency(result.potentialRewardPerShare)}</div>
                  <div className="metric-meta mono">
                    Distance: {formatPercent(result.distancePercent)} • R/R:{' '}
                    {result.riskRewardRatio ? `1 : ${formatNumber(result.riskRewardRatio)}` : '—'}
                  </div>
                </div>
              </div>

              <code className="formula-code mono" style={{ margin: 0 }}>
                {result.formula}
              </code>
              <p className="metric-meta" style={{ margin: 0, lineHeight: 1.55 }}>
                {result.explanation} Price targets are planning benchmarks, never guaranteed outcomes.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
