import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Building2, CheckCircle2, Database, Globe, RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import {
  fetchDirectoryStats,
  searchStocks,
  syncExchangeDirectory,
} from '../services/api';
import { useSelectedStock } from '../hooks/SelectedStockContext';
import { StatusBadge } from '../components/Common/StatusBadge';
import { EmptyState, ErrorBanner, LoadingState } from '../components/Common/FeedbackStates';

const EXAMPLE_SEARCHES = [
  'Infosys',
  'TCS',
  'Reliance Industries',
  'HDFC Bank',
  'Apple',
  'NVIDIA',
  'Shell',
  'Toyota',
  'SAP',
];

const EXCHANGES = ['ALL', 'NSE', 'BSE', 'NASDAQ', 'NYSE', 'LSE', 'XETRA', 'TSE', 'HKEX', 'TSX', 'ASX'];

export function StockSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQ);
  const [exchange, setExchange] = useState('ALL');
  const [results, setResults] = useState([]);
  const [dirStats, setDirStats] = useState(null);
  const [showTools, setShowTools] = useState(false);
  const [syncExchange, setSyncExchange] = useState('NSE');
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState(null);
  const [warning, setWarning] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Direct lookup for ANY registered national or international ticker
  const [directSymbol, setDirectSymbol] = useState('');
  const [directExchange, setDirectExchange] = useState('NSE');

  const { setSelectedStock } = useSelectedStock();
  const navigate = useNavigate();

  const loadMetadata = useCallback(() => {
    fetchDirectoryStats()
      .then((res) => setDirStats(res.data || null))
      .catch(() => setDirStats(null));
  }, []);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    const urlQuery = searchParams.get('q') || '';
    setQuery(urlQuery);
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const res = await searchStocks(query, exchange);
        if (!cancelled) {
          setResults(res.data?.results || []);
          setWarning(res.data?.warning || null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.response?.data?.message || 'Failed to search registered equities.');
          setResults([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, exchange]);

  const openStock = (stock, targetPath = '/analysis') => {
    setSelectedStock(stock);
    navigate(
      `${targetPath}?symbol=${encodeURIComponent(stock.symbol)}&exchange=${encodeURIComponent(stock.exchange || '')}`
    );
  };

  const handleDirectLookup = (e, targetPath = '/analysis') => {
    e.preventDefault();
    const clean = directSymbol.trim().toUpperCase();
    if (!clean) return;
    openStock(
      {
        symbol: clean,
        companyName: clean,
        exchange: directExchange,
        currency: directExchange === 'NSE' || directExchange === 'BSE' ? 'INR' : 'USD',
      },
      targetPath
    );
  };

  const handleSyncExchange = async () => {
    setSyncing(true);
    setSyncMessage(null);
    setError(null);
    try {
      const res = await syncExchangeDirectory(syncExchange);
      setSyncMessage(
        `Synced ${res.data.indexedListings.toLocaleString()} registered companies for ${res.data.exchange} into your searchable database.`
      );
      loadMetadata();
    } catch (err) {
      setError(err?.response?.data?.message || `Unable to sync ${syncExchange} exchange registry.`);
    } finally {
      setSyncing(false);
    }
  };

  const handleQuickQuery = (term) => {
    setQuery(term);
    setSearchParams({ q: term });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Company Search</h1>
          <p className="page-subtitle">
            Search Indian (NSE/BSE) and global exchanges (NASDAQ, NYSE, LSE, XETRA, TSE, HKEX, TSX, ASX).
          </p>
        </div>
        <button
          type="button"
          className={showTools ? 'btn-primary' : 'icon-btn'}
          onClick={() => setShowTools((prev) => !prev)}
        >
          <SlidersHorizontal size={15} />
          {showTools ? 'Hide Registry Tools' : 'Registry & Direct Ticker'}
        </button>
      </div>

      {/* Main Search & Exchange Filter Card */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
          <div className="search-form" style={{ flex: 1, minWidth: 260 }}>
            <Search size={16} color="var(--text-muted)" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchParams(e.target.value ? { q: e.target.value } : {});
              }}
              placeholder="Search any national or international company, ticker, sector, or country..."
              aria-label="Search company name or stock ticker"
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          {EXCHANGES.map((ex) => (
            <button
              key={ex}
              type="button"
              className={exchange === ex ? 'btn-primary' : 'icon-btn'}
              style={{ padding: '6px 12px', fontSize: 12 }}
              onClick={() => setExchange(ex)}
            >
              {ex}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="metric-meta">Quick examples:</span>
          {EXAMPLE_SEARCHES.map((name) => (
            <button
              key={name}
              type="button"
              className="chip-btn"
              onClick={() => handleQuickQuery(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      {/* Collapsible Registry Sync & Direct Any-Ticker Lookup */}
      {showTools && (
        <div className="grid-2" style={{ marginBottom: 24 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <Database size={15} color="var(--accent-primary)" />
                Full Exchange Registry Sync
              </h2>
              <span className="badge badge-info mono">
                {(dirStats?.totalIndexed || 0).toLocaleString()} Indexed
              </span>
            </div>
            <p className="metric-meta" style={{ marginTop: 0, lineHeight: 1.55, marginBottom: 12 }}>
              Pull all publicly registered companies from an entire national or international exchange
              into your local searchable database.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                className="input-sm"
                value={syncExchange}
                onChange={(e) => setSyncExchange(e.target.value)}
              >
                {EXCHANGES.filter((e) => e !== 'ALL').map((ex) => (
                  <option key={ex} value={ex}>
                    {ex} — Full Registered Listings
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn-primary"
                onClick={handleSyncExchange}
                disabled={syncing}
              >
                <RefreshCw size={14} /> {syncing ? 'Syncing Registry...' : `Sync All ${syncExchange} Companies`}
              </button>
            </div>
            {syncMessage && (
              <div style={{ color: 'var(--bullish)', fontSize: 12.5, marginTop: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={14} /> {syncMessage}
              </div>
            )}
          </div>

          <form className="card" onSubmit={(e) => handleDirectLookup(e, '/fundamentals')}>
            <div className="card-header">
              <h2 className="card-title">
                <Globe size={15} color="var(--accent-secondary)" />
                Open Any Registered Ticker Directly
              </h2>
            </div>
            <p className="metric-meta" style={{ marginTop: 0, lineHeight: 1.55, marginBottom: 12 }}>
              Know the exact ticker? Launch its Company Profile, Fundamentals &amp; Financial History
              or Live Technical Analysis directly on any exchange.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                className="input-sm mono"
                style={{ flex: 1, minWidth: 120 }}
                placeholder="Ticker (e.g. SUZLON, NVDA, SHEL)"
                value={directSymbol}
                onChange={(e) => setDirectSymbol(e.target.value.toUpperCase())}
                required
              />
              <select
                className="input-sm"
                value={directExchange}
                onChange={(e) => setDirectExchange(e.target.value)}
              >
                {EXCHANGES.filter((e) => e !== 'ALL').map((ex) => (
                  <option key={ex} value={ex}>
                    {ex}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn-primary">
                Fundamentals
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={(e) => handleDirectLookup(e, '/analysis')}
              >
                Analysis
              </button>
            </div>
          </form>
        </div>
      )}

      {warning && (
        <div className="card" style={{ marginBottom: 16, color: 'var(--accent-secondary)', fontSize: 13 }}>
          {warning}
        </div>
      )}

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingState message="Searching national & international company registries..." />
      ) : results.length === 0 ? (
        <EmptyState
          icon={<Search size={30} />}
          title="No Matching Companies Found"
          description="Try another company name, or click 'Registry & Direct Ticker' above to sync an entire exchange or open a ticker directly."
        />
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th>Company Name</th>
                  <th>Exchange</th>
                  <th>Country</th>
                  <th>Sector / Type</th>
                  <th style={{ textAlign: 'right' }}>Open Workspace</th>
                </tr>
              </thead>
              <tbody>
                {results.map((item) => (
                  <tr key={`${item.symbol}-${item.exchange}`}>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {item.symbol}
                    </td>
                    <td>{item.companyName}</td>
                    <td>
                      <StatusBadge status="HISTORICAL" label={item.exchange || '—'} />
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{item.country || '—'}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{item.sector || '—'}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ marginRight: 6 }}
                        onClick={() => openStock(item, '/fundamentals')}
                      >
                        <Building2 size={14} /> Fundamentals
                      </button>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => openStock(item, '/analysis')}
                      >
                        Analyze <ArrowRight size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
