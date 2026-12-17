import React, { useState } from 'react';
import { Receipt } from 'lucide-react';
import { calcGap, calcSlippage, calcTradingCost } from '../services/api';
import { StatusBadge } from '../components/Common/StatusBadge';
import { ErrorBanner } from '../components/Common/FeedbackStates';
import { formatCurrency, formatPercent } from '../utils/formatters';

export function TradingCostGapSlippagePage() {
  // 1. Trading Cost Estimator
  const [costForm, setCostForm] = useState({
    buyPrice: '200',
    sellPrice: '220',
    quantity: '100',
    brokeragePerOrder: '20',
    statutoryTaxAndExchangePercent: '0.1',
    gstOnBrokeragePercent: '18',
  });
  const [costResult, setCostResult] = useState(null);
  const [costError, setCostError] = useState(null);

  // 2. Opening Gap Analyzer
  const [gapForm, setGapForm] = useState({ previousClose: '1500', todayOpen: '1535' });
  const [gapResult, setGapResult] = useState(null);
  const [gapError, setGapError] = useState(null);

  // 3. Execution Slippage Analyzer
  const [slipForm, setSlipForm] = useState({
    side: 'BUY',
    expectedExecutionPrice: '200',
    actualExecutionPrice: '201.5',
    quantity: '100',
  });
  const [slipResult, setSlipResult] = useState(null);
  const [slipError, setSlipError] = useState(null);

  const handleCostSubmit = async (e) => {
    e.preventDefault();
    setCostError(null);
    try {
      const res = await calcTradingCost({
        buyPrice: Number(costForm.buyPrice),
        sellPrice: Number(costForm.sellPrice),
        quantity: Number(costForm.quantity),
        brokeragePerOrder: Number(costForm.brokeragePerOrder),
        statutoryTaxAndExchangePercent: Number(costForm.statutoryTaxAndExchangePercent),
        gstOnBrokeragePercent: Number(costForm.gstOnBrokeragePercent),
      });
      setCostResult(res.data);
    } catch (err) {
      setCostResult(null);
      setCostError(err?.response?.data?.message || 'Trading cost calculation failed.');
    }
  };

  const handleGapSubmit = async (e) => {
    e.preventDefault();
    setGapError(null);
    try {
      const res = await calcGap({
        previousClose: Number(gapForm.previousClose),
        todayOpen: Number(gapForm.todayOpen),
      });
      setGapResult(res.data);
    } catch (err) {
      setGapResult(null);
      setGapError(err?.response?.data?.message || 'Gap calculation failed.');
    }
  };

  const handleSlipSubmit = async (e) => {
    e.preventDefault();
    setSlipError(null);
    try {
      const res = await calcSlippage({
        side: slipForm.side,
        expectedExecutionPrice: Number(slipForm.expectedExecutionPrice),
        actualExecutionPrice: Number(slipForm.actualExecutionPrice),
        quantity: Number(slipForm.quantity),
      });
      setSlipResult(res.data);
    } catch (err) {
      setSlipResult(null);
      setSlipError(err?.response?.data?.message || 'Slippage calculation failed.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Trading Cost, Opening Gap &amp; Slippage Calculator</h1>
          <p className="page-subtitle">
            Estimate round-trip brokerage/taxes, overnight opening gaps, and buy/sell execution
            slippage via Java TradingCostService and GapSlippageService.
          </p>
        </div>
        <StatusBadge status="SIMULATED" label="SIMULATED ESTIMATES" />
      </div>

      {/* Section 1: Trading Cost Calculator */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <h2 className="card-title">
            <Receipt size={16} color="var(--accent-primary)" />
            1. Round-Trip Trading Cost &amp; Breakeven Estimator
          </h2>
        </div>
        {costError && <ErrorBanner message={costError} />}

        <div className="grid-2" style={{ marginBottom: 0 }}>
          <form onSubmit={handleCostSubmit}>
            <div className="form-grid">
              <label className="form-field">
                <span>Buy Price</span>
                <input type="number" step="any" className="input-sm mono" value={costForm.buyPrice} onChange={(e) => setCostForm({ ...costForm, buyPrice: e.target.value })} required />
              </label>
              <label className="form-field">
                <span>Sell Price</span>
                <input type="number" step="any" className="input-sm mono" value={costForm.sellPrice} onChange={(e) => setCostForm({ ...costForm, sellPrice: e.target.value })} required />
              </label>
              <label className="form-field">
                <span>Quantity (Shares)</span>
                <input type="number" min={1} className="input-sm mono" value={costForm.quantity} onChange={(e) => setCostForm({ ...costForm, quantity: e.target.value })} required />
              </label>
              <label className="form-field">
                <span>Brokerage / Order</span>
                <input type="number" step="any" className="input-sm mono" value={costForm.brokeragePerOrder} onChange={(e) => setCostForm({ ...costForm, brokeragePerOrder: e.target.value })} />
              </label>
              <label className="form-field">
                <span>Statutory &amp; Exchange %</span>
                <input type="number" step="0.01" className="input-sm mono" value={costForm.statutoryTaxAndExchangePercent} onChange={(e) => setCostForm({ ...costForm, statutoryTaxAndExchangePercent: e.target.value })} />
              </label>
              <label className="form-field">
                <span>GST on Brokerage (%)</span>
                <input type="number" step="0.1" className="input-sm mono" value={costForm.gstOnBrokeragePercent} onChange={(e) => setCostForm({ ...costForm, gstOnBrokeragePercent: e.target.value })} />
              </label>
            </div>
            <button type="submit" className="btn-primary" style={{ marginTop: 14 }}>
              Estimate Trading Costs
            </button>
          </form>

          <div>
            {!costResult ? (
              <p className="metric-meta">
                Enter your broker fee and statutory tax assumptions to calculate total charges,
                breakeven points per share, and net simulated P&amp;L.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                <div className="grid-2" style={{ marginBottom: 0 }}>
                  <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                    <div className="metric-meta">Total Estimated Costs</div>
                    <div className="metric-value mono" style={{ color: 'var(--warning)' }}>
                      {formatCurrency(costResult.totalEstimatedCosts)}
                    </div>
                    <div className="metric-meta mono">
                      Breakeven: {formatCurrency(costResult.breakevenPointsPerShare)}/sh
                    </div>
                  </div>
                  <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                    <div className="metric-meta">Net Hypothetical P&amp;L</div>
                    <div
                      className="metric-value mono"
                      style={{ color: costResult.netProfitLoss >= 0 ? 'var(--bullish)' : 'var(--bearish)' }}
                    >
                      {formatCurrency(costResult.netProfitLoss)}
                    </div>
                    <div className="metric-meta mono">Gross: {formatCurrency(costResult.grossProfitLoss)}</div>
                  </div>
                </div>
                <code className="formula-code mono" style={{ margin: 0 }}>
                  {costResult.formula}
                </code>
                <p className="metric-meta" style={{ margin: 0 }}>{costResult.explanation}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 2 & 3: Opening Gap & Slippage side-by-side */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">2. Opening Gap Analysis</h2>
          </div>
          {gapError && <ErrorBanner message={gapError} />}
          <form onSubmit={handleGapSubmit} style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
            <div className="form-grid">
              <label className="form-field">
                <span>Previous Close</span>
                <input type="number" step="any" className="input-sm mono" value={gapForm.previousClose} onChange={(e) => setGapForm({ ...gapForm, previousClose: e.target.value })} required />
              </label>
              <label className="form-field">
                <span>Today&apos;s Open</span>
                <input type="number" step="any" className="input-sm mono" value={gapForm.todayOpen} onChange={(e) => setGapForm({ ...gapForm, todayOpen: e.target.value })} required />
              </label>
            </div>
            <div>
              <button type="submit" className="btn-primary">Analyze Gap</button>
            </div>
          </form>

          {gapResult && (
            <div style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <StatusBadge
                  status={gapResult.classification === 'GAP_UP' ? 'UP' : gapResult.classification === 'GAP_DOWN' ? 'UNREACHABLE' : 'SIMULATED'}
                  label={gapResult.classification}
                />
                <span className="mono" style={{ fontWeight: 700, fontSize: 16 }}>
                  {formatCurrency(gapResult.gapAmount)} ({formatPercent(gapResult.gapPercent)})
                </span>
              </div>
              <code className="formula-code mono" style={{ margin: 0 }}>{gapResult.formula}</code>
              <p className="metric-meta" style={{ margin: 0 }}>{gapResult.explanation}</p>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">3. Execution Slippage Analysis</h2>
          </div>
          {slipError && <ErrorBanner message={slipError} />}
          <form onSubmit={handleSlipSubmit} style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
            <div className="form-grid">
              <label className="form-field">
                <span>Order Side</span>
                <select className="input-sm" value={slipForm.side} onChange={(e) => setSlipForm({ ...slipForm, side: e.target.value })}>
                  <option value="BUY">BUY Order</option>
                  <option value="SELL">SELL Order</option>
                </select>
              </label>
              <label className="form-field">
                <span>Quantity</span>
                <input type="number" min={1} className="input-sm mono" value={slipForm.quantity} onChange={(e) => setSlipForm({ ...slipForm, quantity: e.target.value })} required />
              </label>
              <label className="form-field">
                <span>Expected Execution Price</span>
                <input type="number" step="any" className="input-sm mono" value={slipForm.expectedExecutionPrice} onChange={(e) => setSlipForm({ ...slipForm, expectedExecutionPrice: e.target.value })} required />
              </label>
              <label className="form-field">
                <span>Actual Fill Price</span>
                <input type="number" step="any" className="input-sm mono" value={slipForm.actualExecutionPrice} onChange={(e) => setSlipForm({ ...slipForm, actualExecutionPrice: e.target.value })} required />
              </label>
            </div>
            <div>
              <button type="submit" className="btn-primary">Analyze Slippage</button>
            </div>
          </form>

          {slipResult && (
            <div style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <StatusBadge
                  status={slipResult.adverse ? 'UNREACHABLE' : 'UP'}
                  label={slipResult.classification}
                />
                <span className="mono" style={{ fontWeight: 700 }}>
                  {formatCurrency(slipResult.slippagePerShare)}/sh • Total Impact: {formatCurrency(slipResult.totalSlippageImpact)}
                </span>
              </div>
              <code className="formula-code mono" style={{ margin: 0 }}>{slipResult.formula}</code>
              <p className="metric-meta" style={{ margin: 0 }}>{slipResult.explanation}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
