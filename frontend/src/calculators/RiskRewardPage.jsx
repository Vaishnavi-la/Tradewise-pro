import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Percent } from 'lucide-react';
import { calcRiskReward } from '../services/api';
import { StatusBadge } from '../components/Common/StatusBadge';
import { ErrorBanner } from '../components/Common/FeedbackStates';
import { formatCurrency, formatNumber } from '../utils/formatters';

export function RiskRewardPage() {
  const [form, setForm] = useState({
    direction: 'LONG',
    entryPrice: '200',
    stopLossPrice: '190',
    targetPrice: '220',
    quantity: '50',
    estimatedCosts: '60',
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await calcRiskReward({
        direction: form.direction,
        entryPrice: Number(form.entryPrice),
        stopLossPrice: Number(form.stopLossPrice),
        targetPrice: Number(form.targetPrice),
        quantity: Number(form.quantity),
        estimatedCosts: Number(form.estimatedCosts || 0),
      });
      setResult(res.data);
    } catch (err) {
      setResult(null);
      setError(err?.response?.data?.message || 'Risk/Reward calculation failed.');
    } finally {
      setLoading(false);
    }
  };

  const chartData = result
    ? [
        { name: 'Net Loss at Stop', amount: Number(result.estimatedNetLossAtStop), color: '#ef4444' },
        { name: 'Net Reward at Target', amount: Number(result.estimatedNetRewardAtTarget), color: '#10b981' },
      ]
    : [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Risk &amp; Reward Calculator</h1>
          <p className="page-subtitle">
            Evaluate planned risk, potential reward, R/R ratio, break-even win rate, and estimated
            net outcome via Java RiskRewardService.
          </p>
        </div>
        <StatusBadge status="SIMULATED" label="SIMULATED SCENARIO" />
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="grid-2">
        <form className="card" onSubmit={handleSubmit}>
          <div className="card-header">
            <h2 className="card-title">
              <Percent size={16} color="var(--accent-primary)" />
              Trade Plan Inputs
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
              <span>Quantity (Shares)</span>
              <input
                type="number"
                min={1}
                className="input-sm mono"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                required
              />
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
              <span>Stop-Loss Price</span>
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
              <span>Target Price</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.targetPrice}
                onChange={(e) => setForm({ ...form, targetPrice: e.target.value })}
                required
              />
            </label>

            <label className="form-field">
              <span>Estimated Round-Trip Costs</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.estimatedCosts}
                onChange={(e) => setForm({ ...form, estimatedCosts: e.target.value })}
              />
            </label>
          </div>

          <button type="submit" className="btn-primary" style={{ marginTop: 16 }} disabled={loading}>
            {loading ? 'Calculating in Java...' : 'Calculate Risk / Reward'}
          </button>
        </form>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Risk/Reward &amp; Break-Even Analysis</h2>
          </div>

          {!result ? (
            <p className="metric-meta">
              Enter entry, stop-loss, and target prices to inspect the R/R ratio and mathematical
              break-even win rate before costs.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Risk / Reward Ratio</div>
                  <div className="metric-value mono" style={{ color: 'var(--accent-primary)' }}>
                    {result.ratioDisplay}
                  </div>
                  <div className="metric-meta mono">
                    Risk/sh {formatCurrency(result.riskPerShare)} • Reward/sh {formatCurrency(result.rewardPerShare)}
                  </div>
                </div>

                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Break-Even Win Rate (Before Costs)</div>
                  <div className="metric-value mono">{formatNumber(result.breakEvenWinRatePercent)}%</div>
                  <div className="metric-meta mono">
                    Net Target: {formatCurrency(result.estimatedNetRewardAtTarget)}
                  </div>
                </div>
              </div>

              <div style={{ width: '100%', height: 180 }}>
                <ResponsiveContainer>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={12} />
                    <YAxis stroke="var(--text-secondary)" fontSize={12} />
                    <RechartsTooltip contentStyle={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)', borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <code className="formula-code mono" style={{ margin: 0 }}>
                {result.formula}
              </code>
              <p className="metric-meta" style={{ margin: 0, lineHeight: 1.55 }}>
                {result.explanation}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
