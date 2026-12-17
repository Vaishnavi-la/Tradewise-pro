import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Building2,
  Calendar,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  RefreshCw,
  Search,
  TrendingUp,
} from 'lucide-react';
import { useSelectedStock } from '../hooks/SelectedStockContext';
import { fetchCompanyFundamentals, fetchStockHistory } from '../services/api';
import { CandlestickChart } from '../charts/CandlestickChart';
import { StatusBadge } from '../components/Common/StatusBadge';
import { EmptyState, ErrorBanner, LoadingState } from '../components/Common/FeedbackStates';
import { formatCurrency, formatNumber, formatPercent } from '../utils/formatters';

function formatMetricValue(m, currency) {
  if (!m || !m.available || m.value === null || m.value === undefined) {
    return 'Not Available (—)';
  }
  if (m.unit === '%') return formatPercent(m.value);
  if (m.unit === 'x') return `${formatNumber(m.value)}x`;
  return formatCurrency(m.value, m.unit || currency);
}

const METRIC_LABELS = [
  ['revenue', 'Revenue'],
  ['revenueGrowthPercent', 'Revenue Growth'],
  ['netProfit', 'Net Profit'],
  ['profitGrowthPercent', 'Profit Growth'],
  ['eps', 'Earnings Per Share (EPS)'],
  ['peRatio', 'P/E Ratio'],
  ['pbRatio', 'P/B Ratio'],
  ['roePercent', 'Return on Equity (ROE)'],
  ['rocePercent', 'Return on Capital Employed (ROCE)'],
  ['debtToEquity', 'Debt-to-Equity'],
  ['operatingMarginPercent', 'Operating Margin'],
  ['netProfitMarginPercent', 'Net Profit Margin'],
  ['operatingCashFlow', 'Operating Cash Flow'],
  ['freeCashFlow', 'Free Cash Flow'],
];

export function CompanyFundamentalsPage({ theme = 'dark' }) {
  const [searchParams] = useSearchParams();
  const { selectedStock, setSelectedStock } = useSelectedStock();

  const symbol = (searchParams.get('symbol') || selectedStock?.symbol || '').toUpperCase();
  const exchange = (searchParams.get('exchange') || selectedStock?.exchange || '').toUpperCase();

  const [activeTab, setActiveTab] = useState('profile');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Long-term Stock Price History tab state
  const [priceTimeframe, setPriceTimeframe] = useState('1M');
  const [priceHistory, setPriceHistory] = useState(null);
  const [priceLoading, setPriceLoading] = useState(false);
  const [priceError, setPriceError] = useState(null);

  const loadFundamentals = useCallback(async () => {
    if (!symbol) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCompanyFundamentals(symbol, exchange);
      setData(res.data);
      if (res.data && (!selectedStock || selectedStock.symbol !== symbol)) {
        setSelectedStock({
          symbol,
          companyName: res.data.companyName || symbol,
          exchange: res.data.exchange || exchange,
          currency: res.data.currency,
          sector: res.data.sector,
        });
      }
    } catch (err) {
      setData(null);
      setError(
        err?.response?.data?.message ||
          'Fundamental disclosures unavailable from the current market-data provider.'
      );
    } finally {
      setLoading(false);
    }
  }, [symbol, exchange, selectedStock, setSelectedStock]);

  const loadPriceHistory = useCallback(async () => {
    if (!symbol) return;
    setPriceLoading(true);
    setPriceError(null);
    try {
      const res = await fetchStockHistory(symbol, priceTimeframe, exchange, 250);
      setPriceHistory(res.data);
    } catch (err) {
      setPriceHistory(null);
      setPriceError(err?.response?.data?.message || 'Unable to load historical stock prices.');
    } finally {
      setPriceLoading(false);
    }
  }, [symbol, exchange, priceTimeframe]);

  useEffect(() => {
    loadFundamentals();
  }, [loadFundamentals]);

  useEffect(() => {
    if (activeTab === 'price-history') {
      loadPriceHistory();
    }
  }, [activeTab, loadPriceHistory]);

  const currency = data?.currency || priceHistory?.currency || selectedStock?.currency || 'INR';

  const annualChartData = useMemo(() => {
    return (data?.annualFinancials || [])
      .slice()
      .reverse()
      .map((row) => ({
        year: row.fiscalPeriod ? row.fiscalPeriod.slice(0, 4) : '—',
        revenue: row.revenue,
        netProfit: row.netProfit,
        freeCashFlow: row.freeCashFlow,
      }));
  }, [data]);

  const quarterlyChartData = useMemo(() => {
    return (data?.quarterlyResults || [])
      .slice()
      .reverse()
      .map((q) => ({
        period: q.period,
        revenue: q.revenue,
        netProfit: q.netProfit,
      }));
  }, [data]);

  const priceSummary = useMemo(() => {
    const c = priceHistory?.candles || [];
    if (!c.length) return null;
    const first = c[0];
    const last = c[c.length - 1];
    let high = c[0].high;
    let low = c[0].low;
    for (const bar of c) {
      if (bar.high > high) high = bar.high;
      if (bar.low < low) low = bar.low;
    }
    const retPct = first.close > 0 ? ((last.close - first.close) / first.close) * 100 : null;
    return {
      from: first.timestamp,
      to: last.timestamp,
      startClose: first.close,
      endClose: last.close,
      high,
      low,
      returnPct: retPct,
      count: c.length,
    };
  }, [priceHistory]);

  if (!symbol) {
    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">Company Fundamentals &amp; Financial History</h1>
            <p className="page-subtitle">
              Inspect company profiles, multi-year annual statements, quarterly results, and
              long-term stock price history for any national or international listed equity.
            </p>
          </div>
        </div>
        <EmptyState
          icon={<Search size={32} />}
          title="Select Any Registered Company First"
          description="Search NSE, BSE, NASDAQ, NYSE, LSE, XETRA, TSE, HKEX, TSX, or ASX — or open any ticker directly — to view disclosed fundamentals and financial history."
        >
          <Link to="/search" className="btn-primary" style={{ textDecoration: 'none' }}>
            Open Company Search
          </Link>
        </EmptyState>
      </div>
    );
  }

  const profile = data?.companyProfile;

  return (
    <div>
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="page-title" style={{ marginBottom: 0 }}>
              {data?.companyName || selectedStock?.companyName || symbol}
            </h1>
            <span className="badge badge-info mono">
              {symbol}
              {exchange ? ` • ${exchange}` : ''}
            </span>
            {data && <StatusBadge status={data.dataFreshness} label={`Data: ${data.dataFreshness}`} />}
          </div>
          <p className="page-subtitle" style={{ marginTop: 4 }}>
            {data
              ? `${data.sector || 'Sector —'} ${data.industry ? `• ${data.industry}` : ''} • Source: ${data.dataSource}`
              : 'Authorised company disclosures, financial statements, and historical stock prices.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="icon-btn" onClick={loadFundamentals} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
          <Link
            to={`/analysis?symbol=${encodeURIComponent(symbol)}&exchange=${encodeURIComponent(exchange)}`}
            className="icon-btn"
            style={{ textDecoration: 'none' }}
          >
            Technical Analysis
          </Link>
          <Link to="/search" className="icon-btn" style={{ textDecoration: 'none' }}>
            Change Company
          </Link>
        </div>
      </div>

      {/* 4 Clean Organized Tabs */}
      <div className="tab-strip" role="tablist">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          <Building2 size={15} /> Company Profile &amp; Ratios
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'annual' ? 'active' : ''}`}
          onClick={() => setActiveTab('annual')}
        >
          <FileSpreadsheet size={15} /> Annual Financial History
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'quarterly' ? 'active' : ''}`}
          onClick={() => setActiveTab('quarterly')}
        >
          <Calendar size={15} /> Quarterly Results
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'price-history' ? 'active' : ''}`}
          onClick={() => setActiveTab('price-history')}
        >
          <TrendingUp size={15} /> Long-Term Stock History
        </button>
      </div>

      {activeTab !== 'price-history' && error && (
        <div className="card" style={{ marginBottom: 24, borderLeft: '3px solid var(--accent-primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ flex: 1, minWidth: 240 }}>
              <h2 className="card-title" style={{ marginBottom: 6 }}>
                {/provider is not configured/i.test(error)
                  ? 'Connect a Financial-Data Provider to View Fundamentals'
                  : 'Fundamental Disclosures Notice'}
              </h2>
              <p className="metric-meta" style={{ margin: 0, lineHeight: 1.6 }}>
                {error}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {/provider is not configured/i.test(error) && (
                <Link to="/settings" className="btn-primary" style={{ textDecoration: 'none' }}>
                  Open Settings →
                </Link>
              )}
              <button type="button" className="icon-btn" onClick={loadFundamentals}>
                Retry
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab !== 'price-history' && loading && (
        <LoadingState message={`Loading disclosed company profile & multi-year financials for ${symbol}...`} />
      )}

      {/* TAB 1: Company Profile & Ratios */}
      {activeTab === 'profile' && data && !loading && (
        <>
          {profile && (
            <div className="card" style={{ marginBottom: 18 }}>
              <div className="card-header">
                <h2 className="card-title">
                  <Globe size={16} color="var(--accent-primary)" />
                  Company Profile &amp; Business Background
                </h2>
                {profile.officialSite && (
                  <a
                    href={profile.officialSite}
                    target="_blank"
                    rel="noreferrer"
                    className="chip-btn"
                    style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    Official Website <ExternalLink size={12} />
                  </a>
                )}
              </div>

              {profile.description ? (
                <p style={{ margin: '0 0 16px', fontSize: 13.5, lineHeight: 1.65, color: 'var(--text-secondary)' }}>
                  {profile.description}
                </p>
              ) : (
                <p className="metric-meta" style={{ marginTop: 0 }}>
                  Official business narrative was not included by the current provider for this ticker.
                </p>
              )}

              <div className="grid-4" style={{ marginBottom: 0 }}>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Market Capitalization</div>
                  <div className="metric-value mono" style={{ fontSize: 18 }}>
                    {formatCurrency(profile.marketCap, currency, 0)}
                  </div>
                  <div className="metric-meta">Country: {profile.country || '—'}</div>
                </div>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">52-Week High / Low</div>
                  <div className="mono" style={{ fontWeight: 700, fontSize: 15, marginTop: 6 }}>
                    H: {formatCurrency(profile.week52High, currency)}
                  </div>
                  <div className="mono metric-meta">
                    L: {formatCurrency(profile.week52Low, currency)}
                  </div>
                </div>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Dividend Yield &amp; Beta</div>
                  <div className="metric-value mono" style={{ fontSize: 18 }}>
                    {formatPercent(profile.dividendYieldPercent)}
                  </div>
                  <div className="metric-meta mono">Beta: {formatNumber(profile.beta)}</div>
                </div>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="metric-meta">Fiscal Year End</div>
                  <div className="metric-value" style={{ fontSize: 18 }}>
                    {profile.fiscalYearEnd || '—'}
                  </div>
                  <div className="metric-meta mono">
                    Shares: {formatNumber(profile.sharesOutstanding, 0)}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="card" style={{ marginBottom: 18, padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '15px 18px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 className="card-title">Key Fundamental Ratios &amp; Metrics</h2>
              <span className="metric-meta">Unavailable fields display &quot;Not Available (—)&quot;, never 0</span>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>Disclosed Value</th>
                    <th>Reporting Period</th>
                    <th>Source</th>
                  </tr>
                </thead>
                <tbody>
                  {METRIC_LABELS.map(([key, label]) => {
                    const m = data.metrics?.[key];
                    return (
                      <tr key={key}>
                        <td style={{ fontWeight: 500 }}>{label}</td>
                        <td className="mono" style={{ fontWeight: 600 }}>
                          {formatMetricValue(m, currency)}
                        </td>
                        <td className="mono" style={{ color: 'var(--text-secondary)' }}>
                          {m?.reportingPeriod || '—'}
                        </td>
                        <td style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>
                          {m?.source || data.dataSource}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            {data.disclaimer}
          </div>
        </>
      )}

      {/* TAB 2: Multi-Year Annual Financial Statements History */}
      {activeTab === 'annual' && data && !loading && (
        <>
          {annualChartData.length === 0 ? (
            <EmptyState
              icon={<FileSpreadsheet size={30} />}
              title="No Multi-Year Annual Statements Returned"
              description="The configured provider did not disclose multi-year annual statements for this ticker/exchange tier."
            />
          ) : (
            <>
              <div className="grid-2">
                <div className="card">
                  <div className="card-header">
                    <h2 className="card-title">Multi-Year Revenue &amp; Net Profit Trend</h2>
                  </div>
                  <div style={{ width: '100%', height: 260 }}>
                    <ResponsiveContainer>
                      <BarChart data={annualChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                        <XAxis dataKey="year" stroke="var(--text-secondary)" fontSize={12} />
                        <YAxis stroke="var(--text-secondary)" fontSize={11} />
                        <RechartsTooltip contentStyle={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)', borderRadius: 10, fontSize: 12 }} />
                        <Legend />
                        <Bar dataKey="revenue" name="Revenue" fill="var(--accent-primary)" radius={[5, 5, 0, 0]} />
                        <Bar dataKey="netProfit" name="Net Profit" fill="var(--bullish)" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="card">
                  <div className="card-header">
                    <h2 className="card-title">Multi-Year Free Cash Flow Trend</h2>
                  </div>
                  <div style={{ width: '100%', height: 260 }}>
                    <ResponsiveContainer>
                      <LineChart data={annualChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                        <XAxis dataKey="year" stroke="var(--text-secondary)" fontSize={12} />
                        <YAxis stroke="var(--text-secondary)" fontSize={11} />
                        <RechartsTooltip contentStyle={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)', borderRadius: 10, fontSize: 12 }} />
                        <Line type="monotone" dataKey="freeCashFlow" name="Free Cash Flow" stroke="var(--accent-secondary)" strokeWidth={2.5} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '15px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
                  <h2 className="card-title">Annual Income Statement, Balance Sheet &amp; Cash Flow History</h2>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Fiscal Period</th>
                        <th>Revenue</th>
                        <th>Rev Growth</th>
                        <th>Net Profit</th>
                        <th>Op. Margin</th>
                        <th>Total Assets</th>
                        <th>Total Debt</th>
                        <th>Equity</th>
                        <th>Free Cash Flow</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.annualFinancials.map((row, idx) => (
                        <tr key={idx}>
                          <td className="mono" style={{ fontWeight: 600 }}>{row.fiscalPeriod || '—'}</td>
                          <td className="mono">{formatCurrency(row.revenue, currency, 0)}</td>
                          <td className="mono">{formatPercent(row.revenueGrowthPercent)}</td>
                          <td className="mono">{formatCurrency(row.netProfit, currency, 0)}</td>
                          <td className="mono">{formatPercent(row.operatingMarginPercent)}</td>
                          <td className="mono">{formatCurrency(row.totalAssets, currency, 0)}</td>
                          <td className="mono">{formatCurrency(row.totalDebt, currency, 0)}</td>
                          <td className="mono">{formatCurrency(row.shareholderEquity, currency, 0)}</td>
                          <td className="mono">{formatCurrency(row.freeCashFlow, currency, 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* TAB 3: Quarterly Financial Results */}
      {activeTab === 'quarterly' && data && !loading && (
        <>
          {quarterlyChartData.length === 0 ? (
            <EmptyState
              icon={<Calendar size={30} />}
              title="No Quarterly Financial Results Returned"
              description="Quarterly statement disclosures were not returned by the current provider for this ticker."
            />
          ) : (
            <div className="grid-2">
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Quarterly Revenue vs. Net Profit</h2>
                </div>
                <div style={{ width: '100%', height: 270 }}>
                  <ResponsiveContainer>
                    <BarChart data={quarterlyChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                      <XAxis dataKey="period" stroke="var(--text-secondary)" fontSize={11} />
                      <YAxis stroke="var(--text-secondary)" fontSize={11} />
                      <RechartsTooltip contentStyle={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)', borderRadius: 10, fontSize: 12 }} />
                      <Legend />
                      <Bar dataKey="revenue" name="Revenue" fill="var(--accent-primary)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="netProfit" name="Net Profit" fill="var(--bullish)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '15px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
                  <h2 className="card-title">Quarterly Results History</h2>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Quarter</th>
                        <th>Revenue</th>
                        <th>Net Profit</th>
                        <th>Op. Margin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.quarterlyResults.map((q, idx) => (
                        <tr key={idx}>
                          <td className="mono">{q.period || '—'}</td>
                          <td className="mono">{formatCurrency(q.revenue, currency, 0)}</td>
                          <td className="mono">{formatCurrency(q.netProfit, currency, 0)}</td>
                          <td className="mono">{formatPercent(q.operatingMarginPercent)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 4: Long-Term Historical Stock Price Performance */}
      {activeTab === 'price-history' && (
        <div>
          <div className="card" style={{ marginBottom: 18, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span className="metric-meta" style={{ fontWeight: 600 }}>History Interval:</span>
              {[
                ['1M', 'Monthly (Multi-Year)'],
                ['1w', 'Weekly'],
                ['1d', 'Daily'],
              ].map(([tf, label]) => (
                <button
                  key={tf}
                  type="button"
                  className={priceTimeframe === tf ? 'btn-primary' : 'icon-btn'}
                  onClick={() => setPriceTimeframe(tf)}
                >
                  {label}
                </button>
              ))}
            </div>
            {priceHistory && (
              <StatusBadge
                status={priceHistory.dataFreshness}
                label={`${priceHistory.candleCount} Historical Bars • ${priceHistory.dataSource}`}
              />
            )}
          </div>

          {priceError && <ErrorBanner message={priceError} onRetry={loadPriceHistory} />}
          {priceLoading && <LoadingState message={`Loading ${priceTimeframe} historical stock prices for ${symbol}...`} />}

          {priceSummary && !priceLoading && (
            <>
              <div className="grid-4">
                <div className="card">
                  <div className="metric-meta">Historical Window</div>
                  <div className="mono" style={{ fontWeight: 700, fontSize: 14, marginTop: 6 }}>
                    {String(priceSummary.from).slice(0, 10)} → {String(priceSummary.to).slice(0, 10)}
                  </div>
                  <div className="metric-meta">{priceSummary.count} periods</div>
                </div>
                <div className="card">
                  <div className="metric-meta">Window Price Return</div>
                  <div
                    className="metric-value mono"
                    style={{
                      color:
                        priceSummary.returnPct > 0
                          ? 'var(--bullish)'
                          : priceSummary.returnPct < 0
                            ? 'var(--bearish)'
                            : 'var(--text-primary)',
                    }}
                  >
                    {formatPercent(priceSummary.returnPct)}
                  </div>
                  <div className="metric-meta">Excluding dividends &amp; splits</div>
                </div>
                <div className="card">
                  <div className="metric-meta">Period High</div>
                  <div className="metric-value mono">{formatCurrency(priceSummary.high, currency)}</div>
                </div>
                <div className="card">
                  <div className="metric-meta">Period Low</div>
                  <div className="metric-value mono">{formatCurrency(priceSummary.low, currency)}</div>
                </div>
              </div>

              <div className="card" style={{ padding: 14 }}>
                <CandlestickChart
                  candles={priceHistory.candles}
                  timeframe={priceTimeframe}
                  theme={theme}
                  height={420}
                  showVolume
                />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
