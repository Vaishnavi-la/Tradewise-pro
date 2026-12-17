import React, { useState } from 'react';
import { Crosshair } from 'lucide-react';
import { calcEntry } from '../services/api';
import { StatusBadge } from '../components/Common/StatusBadge';
import { ErrorBanner } from '../components/Common/FeedbackStates';
import { formatCurrency } from '../utils/formatters';

const SETUP_TYPES = [
  { value: 'BREAKOUT', label: 'Breakout Entry' },
  { value: 'BREAKOUT_RETEST', label: 'Breakout Retest Entry' },
  { value: 'PULLBACK', label: 'Pullback Entry' },
  { value: 'SUPPORT_BASED', label: 'Support-Based Entry' },
  { value: 'MOVING_AVERAGE_PULLBACK', label: 'Moving-Average Pullback' },
];

export function EntryCalculatorPage() {
  const [form, setForm] = useState({
    setupType: 'BREAKOUT',
    currentPrice: '200',
    supportLevel: '188',
    resistanceLevel: '205',
    ema20: '196',
    ema50: '190',
    bufferPercent: '0.5',
    manualEntryPrice: '',
    volumeObservation: '',
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const numOrNull = (val) => (val === '' || val === null ? null : Number(val));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await calcEntry({
        setupType: form.setupType,
        currentPrice: Number(form.currentPrice),
        supportLevel: numOrNull(form.supportLevel),
        resistanceLevel: numOrNull(form.resistanceLevel),
        ema20: numOrNull(form.ema20),
        ema50: numOrNull(form.ema50),
        bufferPercent: numOrNull(form.bufferPercent),
        manualEntryPrice: numOrNull(form.manualEntryPrice),
        volumeObservation: form.volumeObservation.trim() || null,
      });
      setResult(res.data);
    } catch (err) {
      setResult(null);
      setError(err?.response?.data?.message || 'Entry calculation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Entry Price Analysis &amp; Planning</h1>
          <p className="page-subtitle">
            Model hypothetical breakout, retest, pullback, support, or moving-average setups with
            explicit invalidation conditions via Java EntryCalculationService.
          </p>
        </div>
        <StatusBadge status="SIMULATED" label="SIMULATED SCENARIO" />
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="grid-2">
        <form className="card" onSubmit={handleSubmit}>
          <div className="card-header">
            <h2 className="card-title">
              <Crosshair size={16} color="var(--accent-primary)" />
              Hypothetical Setup Parameters
            </h2>
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span>Setup Type</span>
              <select
                className="input-sm"
                value={form.setupType}
                onChange={(e) => setForm({ ...form, setupType: e.target.value })}
              >
                {SETUP_TYPES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>Current Reference Price</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.currentPrice}
                onChange={(e) => setForm({ ...form, currentPrice: e.target.value })}
                required
              />
            </label>

            <label className="form-field">
              <span>Relevant Support</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.supportLevel}
                onChange={(e) => setForm({ ...form, supportLevel: e.target.value })}
              />
            </label>

            <label className="form-field">
              <span>Relevant Resistance</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.resistanceLevel}
                onChange={(e) => setForm({ ...form, resistanceLevel: e.target.value })}
              />
            </label>

            <label className="form-field">
              <span>EMA 20</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.ema20}
                onChange={(e) => setForm({ ...form, ema20: e.target.value })}
              />
            </label>

            <label className="form-field">
              <span>EMA 50</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.ema50}
                onChange={(e) => setForm({ ...form, ema50: e.target.value })}
              />
            </label>

            <label className="form-field">
              <span>Confirmation Buffer %</span>
              <input
                type="number"
                step="0.1"
                className="input-sm mono"
                value={form.bufferPercent}
                onChange={(e) => setForm({ ...form, bufferPercent: e.target.value })}
              />
            </label>

            <label className="form-field">
              <span>Manual Entry Override (Optional)</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                placeholder="Leave blank for formula"
                value={form.manualEntryPrice}
                onChange={(e) => setForm({ ...form, manualEntryPrice: e.target.value })}
              />
            </label>
          </div>

          <label className="form-field" style={{ marginTop: 12 }}>
            <span>Volume Observation Note (Optional)</span>
            <input
              type="text"
              className="input-sm"
              placeholder="e.g., Relative volume 1.7x average on test of resistance"
              value={form.volumeObservation}
              onChange={(e) => setForm({ ...form, volumeObservation: e.target.value })}
            />
          </label>

          <button type="submit" className="btn-primary" style={{ marginTop: 16 }} disabled={loading}>
            {loading ? 'Calculating in Java...' : 'Calculate Hypothetical Entry Zone'}
          </button>
        </form>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Java Calculation Output</h2>
            {result?.manuallyAdjusted && <StatusBadge status="DELAYED" label="Manual Override" />}
          </div>

          {!result ? (
            <p className="metric-meta">
              Submit setup parameters on the left to compute a hypothetical entry zone and
              invalidation condition. TradeWise Pro never recommends entering a trade automatically.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Possible Entry Zone</div>
                  <div className="mono" style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>
                    {formatCurrency(result.possibleEntryZoneLow)} –{' '}
                    {formatCurrency(result.possibleEntryZoneHigh)}
                  </div>
                </div>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Reference Entry Price</div>
                  <div className="mono" style={{ fontSize: 18, fontWeight: 700, marginTop: 4, color: 'var(--accent-primary)' }}>
                    {formatCurrency(result.referenceEntryPrice)}
                  </div>
                </div>
              </div>

              <div style={{ padding: 12, borderRadius: 8, background: 'var(--bearish-soft)', fontSize: 13 }}>
                <strong style={{ color: 'var(--bearish)' }}>Invalidation Condition: </strong>
                {result.invalidationCondition}
              </div>

              <div className="metric-meta">
                <strong>Volume Context:</strong> {result.volumeObservation}
              </div>

              <code className="formula-code mono" style={{ margin: 0 }}>
                {result.formula}
              </code>
              <p className="metric-meta" style={{ margin: 0, lineHeight: 1.55 }}>
                {result.explanation} {result.disclaimer}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
