import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { Briefcase, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import {
  createVirtualTrade,
  deleteVirtualTrade,
  fetchVirtualTrades,
  updateVirtualTrade,
} from '../services/api';
import { useSelectedStock } from '../hooks/SelectedStockContext';
import { StatusBadge } from '../components/Common/StatusBadge';
import { EmptyState, ErrorBanner, LoadingState } from '../components/Common/FeedbackStates';
import { formatCurrency, formatNumber } from '../utils/formatters';

export function VirtualTradingPage() {
  const { selectedStock } = useSelectedStock();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    symbol: selectedStock?.symbol || '',
    direction: 'LONG',
    entryPrice: '',
    stopLoss: '',
    target: '',
    quantity: '',
    reasoning: '',
  });

  const [closingTradeId, setClosingTradeId] = useState(null);
  const [exitPriceInput, setExitPriceInput] = useState('');

  useEffect(() => {
    if (selectedStock?.symbol && !form.symbol) {
      setForm((prev) => ({ ...prev, symbol: selectedStock.symbol }));
    }
  }, [selectedStock, form.symbol]);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = statusFilter === 'ALL' ? {} : { status: statusFilter };
      const res = await fetchVirtualTrades(params);
      setLedger(res.data);
    } catch (err) {
      setLedger(null);
      setError(
        err?.response?.data?.message ||
          'Unable to load paper-trading ledger. Ensure MongoDB and Express backend are running.'
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await createVirtualTrade({
        symbol: form.symbol,
        direction: form.direction,
        entryPrice: Number(form.entryPrice),
        stopLoss: Number(form.stopLoss),
        target: Number(form.target),
        quantity: Number(form.quantity),
        reasoning: form.reasoning,
      });
      setForm({
        symbol: selectedStock?.symbol || '',
        direction: 'LONG',
        entryPrice: '',
        stopLoss: '',
        target: '',
        quantity: '',
        reasoning: '',
      });
      await loadLedger();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to log simulated trade.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseTrade = async (tradeId) => {
    const exitNum = Number(exitPriceInput);
    if (!Number.isFinite(exitNum) || exitNum <= 0) return;
    setError(null);
    try {
      await updateVirtualTrade(tradeId, { exitPrice: exitNum, status: 'CLOSED' });
      setClosingTradeId(null);
      setExitPriceInput('');
      await loadLedger();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to close simulated trade.');
    }
  };

  const handleDelete = async (tradeId) => {
    try {
      await deleteVirtualTrade(tradeId);
      await loadLedger();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to delete simulated trade.');
    }
  };

  const equityCurve = useMemo(() => {
    const closed = (ledger?.trades || [])
      .filter((t) => t.status === 'CLOSED' && t.simulatedProfitLoss !== null)
      .slice()
      .reverse();
    let cumulative = 0;
    return closed.map((t, i) => {
      cumulative += Number(t.simulatedProfitLoss || 0);
      return {
        trade: `#${i + 1} ${t.symbol}`,
        cumulativePnl: Number(cumulative.toFixed(2)),
      };
    });
  }, [ledger]);

  const exp = ledger?.expectancy;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Virtual Trading (Paper Trading)</h1>
          <p className="page-subtitle">
            Practice swing-trading risk discipline with simulated positions persisted in MongoDB and
            expectancy calculated in Java. Zero broker connectivity or real order execution.
          </p>
        </div>
        <StatusBadge status="SIMULATED" label="100% SIMULATED PAPER LEDGER" />
      </div>

      {error && <ErrorBanner message={error} onRetry={loadLedger} />}

      {/* Java Expectancy Summary Cards */}
      <div className="grid-4">
        <div className="card">
          <div className="metric-meta">Simulated Win Rate</div>
          <div className="metric-value mono">
            {exp ? `${formatNumber(exp.winRatePercent)}%` : '—'}
          </div>
          <div className="metric-meta mono">
            {exp ? `${exp.winningTrades}W / ${exp.losingTrades}L / ${exp.breakEvenTrades}BE` : 'Close trades to compute'}
          </div>
        </div>

        <div className="card">
          <div className="metric-meta">Simulated Expectancy / Trade</div>
          <div
            className="metric-value mono"
            style={{
              color:
                exp?.expectancyPerTrade > 0
                  ? 'var(--bullish)'
                  : exp?.expectancyPerTrade < 0
                    ? 'var(--bearish)'
                    : 'var(--text-primary)',
            }}
          >
            {exp ? formatCurrency(exp.expectancyPerTrade) : '—'}
          </div>
          <div className="metric-meta">Calculated by Java ExpectancyService</div>
        </div>

        <div className="card">
          <div className="metric-meta">Net Simulated P&amp;L</div>
          <div
            className="metric-value mono"
            style={{
              color:
                exp?.netProfitLoss > 0
                  ? 'var(--bullish)'
                  : exp?.netProfitLoss < 0
                    ? 'var(--bearish)'
                    : 'var(--text-primary)',
            }}
          >
            {exp ? formatCurrency(exp.netProfitLoss) : '—'}
          </div>
          <div className="metric-meta mono">
            Profit Factor: {exp?.profitFactor ? `${formatNumber(exp.profitFactor)}x` : '—'}
          </div>
        </div>

        <div className="card">
          <div className="metric-meta">Open / Closed Trades</div>
          <div className="metric-value mono">
            {ledger ? `${ledger.counts.open} / ${ledger.counts.closed}` : '—'}
          </div>
          <div className="metric-meta">Total recorded: {ledger?.counts?.total ?? 0}</div>
        </div>
      </div>

      <div className="grid-2">
        {/* New Paper Trade Form */}
        <form className="card" onSubmit={handleCreate}>
          <div className="card-header">
            <h2 className="card-title">
              <Plus size={16} color="var(--accent-primary)" />
              Log Hypothetical Paper Trade
            </h2>
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span>Stock Symbol</span>
              <input
                type="text"
                className="input-sm mono"
                placeholder="e.g. INFY"
                value={form.symbol}
                onChange={(e) => setForm({ ...form, symbol: e.target.value.toUpperCase() })}
                required
              />
            </label>
            <label className="form-field">
              <span>Direction</span>
              <select
                className="input-sm"
                value={form.direction}
                onChange={(e) => setForm({ ...form, direction: e.target.value })}
              >
                <option value="LONG">LONG</option>
                <option value="SHORT">SHORT</option>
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
              <span>Quantity (Whole Shares)</span>
              <input
                type="number"
                min={1}
                step={1}
                className="input-sm mono"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                required
              />
            </label>
            <label className="form-field">
              <span>Planned Stop-Loss</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.stopLoss}
                onChange={(e) => setForm({ ...form, stopLoss: e.target.value })}
                required
              />
            </label>
            <label className="form-field">
              <span>Planned Target</span>
              <input
                type="number"
                step="any"
                className="input-sm mono"
                value={form.target}
                onChange={(e) => setForm({ ...form, target: e.target.value })}
                required
              />
            </label>
          </div>

          <label className="form-field" style={{ marginTop: 12 }}>
            <span>Trading Reason / Thesis</span>
            <textarea
              rows={2}
              className="input-sm"
              placeholder="Document why you are simulating this setup and what invalidates it..."
              value={form.reasoning}
              onChange={(e) => setForm({ ...form, reasoning: e.target.value })}
            />
          </label>

          <button type="submit" className="btn-primary" style={{ marginTop: 14 }} disabled={submitting}>
            {submitting ? 'Saving...' : 'Save Simulated Trade'}
          </button>
        </form>

        {/* Cumulative Simulated Equity Curve */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Cumulative Simulated P&amp;L Curve</h2>
          </div>
          {equityCurve.length > 0 ? (
            <div style={{ width: '100%', height: 245 }}>
              <ResponsiveContainer>
                <LineChart data={equityCurve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="trade" stroke="var(--text-secondary)" fontSize={11} />
                  <YAxis stroke="var(--text-secondary)" fontSize={11} />
                  <RechartsTooltip contentStyle={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)', borderRadius: 8, fontSize: 12 }} />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Line type="monotone" dataKey="cumulativePnl" stroke="#38bdf8" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="metric-meta">
              Close at least one simulated trade with an exit price to plot your cumulative
              paper-trading P&amp;L curve and Java expectancy formula.
            </p>
          )}
          {exp && (
            <code className="formula-code mono" style={{ marginTop: 10, marginBottom: 0 }}>
              {exp.formula}
            </code>
          )}
        </div>
      </div>

      {/* Trade History Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <h2 className="card-title">
            <Briefcase size={16} color="var(--accent-primary)" />
            Simulated Trading History
          </h2>
          <div style={{ display: 'flex', gap: 6 }}>
            {['ALL', 'OPEN', 'CLOSED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                type="button"
                className={statusFilter === st ? 'btn-primary' : 'icon-btn'}
                onClick={() => setStatusFilter(st)}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 20 }}>
            <LoadingState message="Loading simulated paper trades from MongoDB..." />
          </div>
        ) : !ledger?.trades?.length ? (
          <div style={{ padding: 20 }}>
            <EmptyState
              icon={<Briefcase size={28} />}
              title="No Simulated Trades Recorded Yet"
              description="Log your first hypothetical paper trade above to track planned vs. actual simulated outcomes."
            />
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Dir</th>
                  <th>Entry / Exit</th>
                  <th>Stop / Target</th>
                  <th>Qty</th>
                  <th>Planned R/R</th>
                  <th>Simulated P&amp;L</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {ledger.trades.map((t) => (
                  <tr key={t._id}>
                    <td>
                      <div className="mono" style={{ fontWeight: 600 }}>{t.symbol}</div>
                      {t.reasoning && <div className="metric-meta" style={{ maxWidth: 200 }}>{t.reasoning}</div>}
                    </td>
                    <td className="mono">{t.direction}</td>
                    <td className="mono">
                      {formatCurrency(t.entryPrice)}
                      <div className="metric-meta">Exit: {formatCurrency(t.exitPrice)}</div>
                    </td>
                    <td className="mono">
                      SL {formatCurrency(t.stopLoss)}
                      <div className="metric-meta">TGT {formatCurrency(t.target)}</div>
                    </td>
                    <td className="mono">{t.quantity}</td>
                    <td className="mono">
                      1 : {formatNumber(t.plannedComparison?.plannedRiskRewardRatio)}
                      <div className="metric-meta">
                        Plan: +{formatCurrency(t.plannedComparison?.plannedRewardTotal)}
                      </div>
                    </td>
                    <td
                      className="mono"
                      style={{
                        fontWeight: 600,
                        color:
                          t.simulatedProfitLoss > 0
                            ? 'var(--bullish)'
                            : t.simulatedProfitLoss < 0
                              ? 'var(--bearish)'
                              : 'var(--text-secondary)',
                      }}
                    >
                      {formatCurrency(t.simulatedProfitLoss)}
                    </td>
                    <td>
                      <StatusBadge
                        status={t.status === 'OPEN' ? 'DELAYED' : t.status === 'CLOSED' ? 'UP' : 'SIMULATED'}
                        label={t.status}
                      />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {t.status === 'OPEN' && closingTradeId !== t._id && (
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ marginRight: 6 }}
                          onClick={() => {
                            setClosingTradeId(t._id);
                            setExitPriceInput(String(t.target));
                          }}
                        >
                          <CheckCircle2 size={14} /> Close
                        </button>
                      )}
                      {closingTradeId === t._id && (
                        <span style={{ display: 'inline-flex', gap: 4, marginRight: 6 }}>
                          <input
                            type="number"
                            step="any"
                            className="input-sm mono"
                            style={{ width: 85 }}
                            value={exitPriceInput}
                            onChange={(e) => setExitPriceInput(e.target.value)}
                            placeholder="Exit"
                          />
                          <button type="button" className="btn-primary" onClick={() => handleCloseTrade(t._id)}>
                            Save
                          </button>
                        </span>
                      )}
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="Delete trade"
                        onClick={() => handleDelete(t._id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
