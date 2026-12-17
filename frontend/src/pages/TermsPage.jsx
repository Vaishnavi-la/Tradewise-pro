import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Globe, Scale, ShieldCheck } from 'lucide-react';
import { StatusBadge } from '../components/Common/StatusBadge';

export function TermsPage() {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Terms, Conditions &amp; Risk Disclosures</h1>
          <p className="page-subtitle">
            Educational scope, market-data licensing transparency, risk disclaimers, and platform
            usage terms for TradeWise Pro.
          </p>
        </div>
        <StatusBadge status="HISTORICAL" label="Policy & Compliance" />
      </div>

      <div style={{ display: 'grid', gap: 18 }}>
        <div className="card" style={{ borderLeft: '3px solid var(--bearish)' }}>
          <div className="card-header">
            <h2 className="card-title">
              <AlertTriangle size={16} color="var(--bearish)" />
              1. Educational &amp; Research Platform Only (No Financial Advice)
            </h2>
          </div>
          <p className="metric-meta" style={{ fontSize: 13.5, lineHeight: 1.65, margin: 0 }}>
            TradeWise Pro is strictly an analytical, technical-indicator, risk-calculation, and
            simulated paper-trading educational platform. It is <strong>not</strong> an automated
            trading system, does <strong>not</strong> connect to any live brokerage or execute real
            orders, and <strong>never</strong> guarantees profits or describes any technical
            indicator, support/resistance zone, or alignment as a certain buy or sell signal. Users
            remain solely responsible for their own financial decisions and should consult a
            qualified, registered financial adviser (such as a SEBI-registered adviser in India)
            before making real investment decisions.
          </p>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Globe size={16} color="var(--accent-primary)" />
              2. Market Data Accuracy, Freshness &amp; Provider Licensing
            </h2>
          </div>
          <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.75 }}>
            <li>
              <strong>No Fabricated Data:</strong> TradeWise Pro never invents stock prices,
              historical OHLCV candles, or financial statement ratios. Unavailable disclosures are
              explicitly shown as <code className="mono">Not Available (—)</code> and are never
              substituted with zero.
            </li>
            <li>
              <strong>Authorised Providers Only:</strong> Live quotes, historical OHLCV data, and
              company fundamentals require an authorised market-data provider API key configured in{' '}
              <Link to="/settings" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                Settings → Market Data Provider
              </Link>
              . Exchange websites are never scraped.
            </li>
            <li>
              <strong>Freshness Labeling:</strong> Every figure is explicitly labeled{' '}
              <strong>LIVE</strong>, <strong>DELAYED</strong>, <strong>HISTORICAL</strong>, or{' '}
              <strong>SIMULATED</strong>. Delayed or closed-market data is never labeled as live.
            </li>
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Scale size={16} color="var(--accent-secondary)" />
              3. Market Risk, Stop-Loss Gaps &amp; Slippage Disclosures
            </h2>
          </div>
          <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.75 }}>
            <li>
              Stop-loss prices calculated by this platform are hypothetical planning levels. Real
              stop-loss orders can execute at materially worse prices during overnight gaps, circuit
              halts, or low-liquidity sessions (adverse slippage).
            </li>
            <li>
              A higher reward-to-risk ratio lowers the mathematical break-even win rate before
              costs, but never guarantees a profitable trading strategy.
            </li>
            <li>
              Past simulated paper-trading expectancy, historical financial growth, and back-looked
              technical patterns do not guarantee future performance.
            </li>
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <ShieldCheck size={16} color="var(--bullish)" />
              4. API Key &amp; Account Security Terms
            </h2>
          </div>
          <p className="metric-meta" style={{ fontSize: 13.5, lineHeight: 1.65, margin: 0 }}>
            User passwords are salted and hashed with bcrypt (12 rounds). Saved market-data provider
            keys are encrypted at rest using AES-256-GCM. Generated TradeWise Pro client API keys
            (<code className="mono">twp_live_...</code>) are stored exclusively as SHA-256 hashes
            and may be revoked immediately at any time from Settings.
          </p>
        </div>
      </div>
    </div>
  );
}
