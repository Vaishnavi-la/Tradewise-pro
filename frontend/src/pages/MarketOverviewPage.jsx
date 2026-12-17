import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Globe,
  Scale,
  Search,
} from 'lucide-react';
import { StatusBadge } from '../components/Common/StatusBadge';
import { fetchJournalEntries, fetchVirtualTrades } from '../services/api';
import { useSelectedStock } from '../hooks/SelectedStockContext';
import { formatCurrency, formatNumber } from '../utils/formatters';

const FEATURED_EQUITIES = [
  { symbol: 'INFY', companyName: 'Infosys Limited', exchange: 'NSE', sector: 'IT Services', currency: 'INR' },
  { symbol: 'TCS', companyName: 'Tata Consultancy Services', exchange: 'NSE', sector: 'IT Services', currency: 'INR' },
  { symbol: 'RELIANCE', companyName: 'Reliance Industries', exchange: 'NSE', sector: 'Energy & Retail', currency: 'INR' },
  { symbol: 'AAPL', companyName: 'Apple Inc.', exchange: 'NASDAQ', sector: 'Technology', currency: 'USD' },
];

export function MarketOverviewPage({ health }) {
  const [ledger, setLedger] = useState(null);
  const [journalCount, setJournalCount] = useState(null);
  const { setSelectedStock } = useSelectedStock();
  const navigate = useNavigate();

  const marketProvider = health?.components?.marketDataProvider;
  const providerConnected = marketProvider?.status === 'UP';

  useEffect(() => {
    fetchVirtualTrades()
      .then((res) => setLedger(res.data || null))
      .catch(() => setLedger(null));

    fetchJournalEntries()
      .then((res) => setJournalCount(res.data?.count ?? 0))
      .catch(() => setJournalCount(null));
  }, []);

  const equityCurve = useMemo(() => {
    const closed = (ledger?.trades || [])
      .filter((t) => t.status === 'CLOSED' && t.simulatedProfitLoss !== null)
      .slice()
      .reverse();
    let total = 0;
    return closed.map((t, i) => {
      total += Number(t.simulatedProfitLoss || 0);
      return {
        label: `#${i + 1} ${t.symbol}`,
        pnl: Number(total.toFixed(2)),
      };
    });
  }, [ledger]);

  const handleOpenStock = (stock) => {
    setSelectedStock(stock);
    navigate(`/analysis?symbol=${encodeURIComponent(stock.symbol)}&exchange=${encodeURIComponent(stock.exchange)}`);
  };

  const exp = ledger?.expectancy;

  return (
    <div>
      {/* Minimal, Breathable Hero Section */}
      <section className="hero-card hero-spacious">
        <span className="badge badge-info" style={{ marginBottom: 14 }}>
          Swing Trading &amp; Risk Lab
        </span>
        <h1 className="hero-title" style={{ fontSize: 30, marginBottom: 12 }}>
          Clarity for every chart, setup &amp; risk decision.
        </h1>
        <p className="hero-subtitle" style={{ marginBottom: 24, maxWidth: 600 }}>
          Analyze national and international equities, calculate transparent technical indicators,
          size positions with discipline, and practice with simulated paper trading.
        </p>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/search" className="btn-primary" style={{ textDecoration: 'none', padding: '10px 18px' }}>
            <Search size={15} /> Explore Markets <ArrowRight size={14} />
          </Link>
          <Link to="/calculators/position-sizing" className="icon-btn" style={{ textDecoration: 'none', padding: '10px 18px' }}>
            <Scale size={15} /> Risk Calculators
          </Link>
          <Link to="/virtual-trading" className="icon-btn" style={{ textDecoration: 'none', padding: '10px 18px' }}>
            <Briefcase size={15} /> Paper Trading
          </Link>
        </div>
      </section>

      {/* Calm 3-Column Summary Row */}
      <section className="grid-3">
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <Briefcase size={15} color="var(--accent-primary)" />
              Paper Portfolio
            </span>
            <StatusBadge status="SIMULATED" label="Simulated" />
          </div>
          <div className="metric-value mono">
            {ledger ? ledger.counts.open : '0'}{' '}
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>open</span>
          </div>
          <div className="metric-meta">
            {exp
              ? `Win rate ${formatNumber(exp.winRatePercent)}% • Expectancy ${formatCurrency(exp.expectancyPerTrade)}`
              : 'Track hypothetical setups & expectancy'}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <BookOpen size={15} color="var(--accent-secondary)" />
              Trading Journal
            </span>
          </div>
          <div className="metric-value mono">{journalCount !== null ? journalCount : '0'}</div>
          <div className="metric-meta">
            <Link to="/journal" style={{ color: 'var(--accent-primary)', fontWeight: 600, textDecoration: 'none' }}>
              Review entries &amp; export CSV →
            </Link>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <Globe size={15} color="var(--accent-primary)" />
              Market Data Feed
            </span>
            <StatusBadge
              status={providerConnected ? 'UP' : 'DEGRADED'}
              label={providerConnected ? 'Active' : 'Setup'}
            />
          </div>
          <div className="metric-value" style={{ fontSize: 19 }}>
            {providerConnected ? marketProvider.provider : 'Not Connected'}
          </div>
          <div className="metric-meta">
            {providerConnected ? (
              'Authorised live & historical feed ready.'
            ) : (
              <Link to="/settings" style={{ color: 'var(--accent-primary)', fontWeight: 600, textDecoration: 'none' }}>
                Connect provider key in Settings →
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Clean 2-Column Focus Area */}
      <section className="grid-2" style={{ marginBottom: 0 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Featured Markets</h2>
            <Link to="/search" style={{ fontSize: 12.5, color: 'var(--accent-primary)', textDecoration: 'none', fontWeight: 600 }}>
              View all markets →
            </Link>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {FEATURED_EQUITIES.map((stock) => (
              <button
                key={`${stock.symbol}-${stock.exchange}`}
                type="button"
                onClick={() => handleOpenStock(stock)}
                className="market-row-btn"
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="mono" style={{ fontWeight: 700, fontSize: 14 }}>
                      {stock.symbol}
                    </span>
                    <span className="phase-chip">{stock.exchange}</span>
                  </div>
                  <div className="metric-meta" style={{ marginTop: 2 }}>
                    {stock.companyName} • {stock.sector}
                  </div>
                </div>
                <ArrowUpRight size={16} color="var(--accent-primary)" />
              </button>
            ))}
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="card-header">
            <h2 className="card-title">Simulated Equity Curve</h2>
            <Link to="/virtual-trading" style={{ fontSize: 12.5, color: 'var(--accent-primary)', textDecoration: 'none', fontWeight: 600 }}>
              Open ledger →
            </Link>
          </div>

          {equityCurve.length > 0 ? (
            <div style={{ width: '100%', height: 225, marginTop: 'auto' }}>
              <ResponsiveContainer>
                <AreaChart data={equityCurve} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="label" stroke="var(--text-secondary)" fontSize={11} />
                  <YAxis stroke="var(--text-secondary)" fontSize={11} />
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-strong)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Area
                    type="monotone"
                    dataKey="pnl"
                    stroke="var(--accent-primary)"
                    fill="var(--accent-primary-soft)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '28px 16px',
                background: 'var(--bg-elevated)',
                borderRadius: 12,
              }}
            >
              <p className="metric-meta" style={{ maxWidth: 320, margin: '0 0 16px', lineHeight: 1.65 }}>
                Log and close a simulated paper trade to visualize your cumulative performance
                curve here.
              </p>
              <Link to="/virtual-trading" className="btn-primary" style={{ textDecoration: 'none' }}>
                Start Paper Trading
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
