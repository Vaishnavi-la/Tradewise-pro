import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Download, Plus, Search, Trash2 } from 'lucide-react';
import {
  createJournalEntry,
  deleteJournalEntry,
  downloadJournalCsv,
  fetchJournalEntries,
} from '../services/api';
import { TIMEFRAME_OPTIONS, useSelectedStock } from '../hooks/SelectedStockContext';
import { StatusBadge } from '../components/Common/StatusBadge';
import { EmptyState, ErrorBanner, LoadingState } from '../components/Common/FeedbackStates';

const OUTCOMES = ['PENDING', 'TARGET_HIT', 'STOP_HIT', 'MANUAL_EXIT', 'NO_TRADE'];

export function TradingJournalPage() {
  const { selectedStock, timeframe } = useSelectedStock();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  // Filters
  const [searchQ, setSearchQ] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [timeframeFilter, setTimeframeFilter] = useState('');

  const [form, setForm] = useState({
    companyName: selectedStock?.companyName || '',
    symbol: selectedStock?.symbol || '',
    exchange: selectedStock?.exchange || 'NSE',
    timeframe: timeframe || '1d',
    ema20: '',
    ema50: '',
    sma20: '',
    sma50: '',
    supportLevels: '',
    resistanceLevels: '',
    volumeAnalysis: '',
    rsi: '',
    macd: '',
    entry: '',
    stopLoss: '',
    target: '',
    quantity: '',
    riskReward: '',
    outcome: 'PENDING',
    observations: '',
    reasoning: '',
    lessonsLearned: '',
  });

  const loadEntries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchJournalEntries({
        q: searchQ || undefined,
        outcome: outcomeFilter || undefined,
        timeframe: timeframeFilter || undefined,
      });
      setEntries(res.data?.entries || []);
    } catch (err) {
      setEntries([]);
      setError(
        err?.response?.data?.message ||
          'Unable to load trading journal. Ensure MongoDB and Express backend are running.'
      );
    } finally {
      setLoading(false);
    }
  }, [searchQ, outcomeFilter, timeframeFilter]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createJournalEntry({
        companyName: form.companyName,
        symbol: form.symbol,
        exchange: form.exchange,
        timeframe: form.timeframe,
        outcome: form.outcome,
        observations: form.observations,
        reasoning: form.reasoning,
        lessonsLearned: form.lessonsLearned,
        snapshot: {
          ema20: form.ema20,
          ema50: form.ema50,
          sma20: form.sma20,
          sma50: form.sma50,
          supportLevels: form.supportLevels,
          resistanceLevels: form.resistanceLevels,
          volumeAnalysis: form.volumeAnalysis,
          rsi: form.rsi,
          macd: form.macd,
          entry: form.entry,
          stopLoss: form.stopLoss,
          target: form.target,
          quantity: form.quantity,
          riskReward: form.riskReward,
        },
      });
      setForm((prev) => ({
        ...prev,
        observations: '',
        reasoning: '',
        lessonsLearned: '',
      }));
      await loadEntries();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to save journal entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteJournalEntry(id);
      await loadEntries();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to delete journal entry.');
    }
  };

  const handleExportCsv = async () => {
    setError(null);
    try {
      const blob = await downloadJournalCsv({
        q: searchQ || undefined,
        outcome: outcomeFilter || undefined,
        timeframe: timeframeFilter || undefined,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'tradewise-pro-journal.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to export CSV.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Trading Journal</h1>
          <p className="page-subtitle">
            Record full technical snapshots (EMA, SMA, S/R, Volume, RSI, MACD), risk plans, trade
            reasoning, outcomes, and lessons learned — with filtering and CSV export.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={handleExportCsv}>
          <Download size={14} /> Export CSV
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadEntries} />}

      {/* New Journal Entry Form */}
      <form className="card" style={{ marginBottom: 18 }} onSubmit={handleSubmit}>
        <div className="card-header">
          <h2 className="card-title">
            <Plus size={16} color="var(--accent-primary)" />
            New Trading Journal Entry
          </h2>
        </div>

        <div className="grid-4" style={{ marginBottom: 12 }}>
          <label className="form-field">
            <span>Company Name</span>
            <input type="text" className="input-sm" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} placeholder="Infosys Limited" />
          </label>
          <label className="form-field">
            <span>Symbol</span>
            <input type="text" className="input-sm mono" value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value.toUpperCase() })} placeholder="INFY" />
          </label>
          <label className="form-field">
            <span>Exchange</span>
            <input type="text" className="input-sm mono" value={form.exchange} onChange={(e) => setForm({ ...form, exchange: e.target.value.toUpperCase() })} placeholder="NSE" />
          </label>
          <label className="form-field">
            <span>Timeframe &amp; Outcome</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <select className="input-sm" style={{ flex: 1 }} value={form.timeframe} onChange={(e) => setForm({ ...form, timeframe: e.target.value })}>
                {TIMEFRAME_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              <select className="input-sm" style={{ flex: 1 }} value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })}>
                {OUTCOMES.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>
          </label>
        </div>

        <div className="grid-4" style={{ marginBottom: 12 }}>
          <label className="form-field">
            <span>EMA 20 / EMA 50</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input-sm mono" style={{ width: '50%' }} placeholder="EMA20" value={form.ema20} onChange={(e) => setForm({ ...form, ema20: e.target.value })} />
              <input className="input-sm mono" style={{ width: '50%' }} placeholder="EMA50" value={form.ema50} onChange={(e) => setForm({ ...form, ema50: e.target.value })} />
            </div>
          </label>
          <label className="form-field">
            <span>SMA 20 / SMA 50</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input-sm mono" style={{ width: '50%' }} placeholder="SMA20" value={form.sma20} onChange={(e) => setForm({ ...form, sma20: e.target.value })} />
              <input className="input-sm mono" style={{ width: '50%' }} placeholder="SMA50" value={form.sma50} onChange={(e) => setForm({ ...form, sma50: e.target.value })} />
            </div>
          </label>
          <label className="form-field">
            <span>Support / Resistance</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input-sm mono" style={{ width: '50%' }} placeholder="Support" value={form.supportLevels} onChange={(e) => setForm({ ...form, supportLevels: e.target.value })} />
              <input className="input-sm mono" style={{ width: '50%' }} placeholder="Resist." value={form.resistanceLevels} onChange={(e) => setForm({ ...form, resistanceLevels: e.target.value })} />
            </div>
          </label>
          <label className="form-field">
            <span>RSI / MACD / Volume</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input-sm mono" style={{ width: '33%' }} placeholder="RSI" value={form.rsi} onChange={(e) => setForm({ ...form, rsi: e.target.value })} />
              <input className="input-sm mono" style={{ width: '33%' }} placeholder="MACD" value={form.macd} onChange={(e) => setForm({ ...form, macd: e.target.value })} />
              <input className="input-sm mono" style={{ width: '34%' }} placeholder="RelVol" value={form.volumeAnalysis} onChange={(e) => setForm({ ...form, volumeAnalysis: e.target.value })} />
            </div>
          </label>
        </div>

        <div className="grid-4" style={{ marginBottom: 12 }}>
          <label className="form-field">
            <span>Entry / Stop-Loss</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input-sm mono" style={{ width: '50%' }} placeholder="Entry" value={form.entry} onChange={(e) => setForm({ ...form, entry: e.target.value })} />
              <input className="input-sm mono" style={{ width: '50%' }} placeholder="Stop" value={form.stopLoss} onChange={(e) => setForm({ ...form, stopLoss: e.target.value })} />
            </div>
          </label>
          <label className="form-field">
            <span>Target / Qty / R:R</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input-sm mono" style={{ width: '35%' }} placeholder="Target" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
              <input className="input-sm mono" style={{ width: '30%' }} placeholder="Qty" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
              <input className="input-sm mono" style={{ width: '35%' }} placeholder="1:2" value={form.riskReward} onChange={(e) => setForm({ ...form, riskReward: e.target.value })} />
            </div>
          </label>
          <label className="form-field">
            <span>Technical Observations *</span>
            <input type="text" className="input-sm" required placeholder="Trend, volume, structure notes..." value={form.observations} onChange={(e) => setForm({ ...form, observations: e.target.value })} />
          </label>
          <label className="form-field">
            <span>Trade Reasoning *</span>
            <input type="text" className="input-sm" required placeholder="Setup thesis and invalidation..." value={form.reasoning} onChange={(e) => setForm({ ...form, reasoning: e.target.value })} />
          </label>
        </div>

        <label className="form-field" style={{ marginBottom: 12 }}>
          <span>Lessons Learned</span>
          <textarea rows={2} className="input-sm" placeholder="Post-review reflection on execution discipline, sizing, or patience..." value={form.lessonsLearned} onChange={(e) => setForm({ ...form, lessonsLearned: e.target.value })} />
        </label>

        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? 'Saving Entry...' : 'Save Journal Entry'}
        </button>
      </form>

      {/* Filter Toolbar */}
      <div className="card" style={{ marginBottom: 18, padding: '12px 16px' }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="search-form" style={{ flex: 1, minWidth: 220 }}>
            <Search size={15} color="var(--text-muted)" />
            <input
              type="text"
              placeholder="Search journal by symbol, company, reasoning, or lessons..."
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
            />
          </div>
          <select className="input-sm" value={outcomeFilter} onChange={(e) => setOutcomeFilter(e.target.value)}>
            <option value="">All Outcomes</option>
            {OUTCOMES.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
          <select className="input-sm" value={timeframeFilter} onChange={(e) => setTimeframeFilter(e.target.value)}>
            <option value="">All Timeframes</option>
            {TIMEFRAME_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Journal Entries List */}
      {loading ? (
        <LoadingState message="Loading journal entries from MongoDB..." />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={30} />}
          title="No Journal Entries Found"
          description="Record your technical observations, reasoning, and lessons learned above to build a reviewable swing-trading log."
        />
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {entries.map((entry) => (
            <div key={entry._id} className="card">
              <div className="card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong className="mono">{entry.symbol || 'GENERAL'}</strong>
                  {entry.companyName && <span>— {entry.companyName}</span>}
                  {entry.exchange && <StatusBadge status="HISTORICAL" label={entry.exchange} />}
                  {entry.timeframe && <StatusBadge status="SIMULATED" label={entry.timeframe} />}
                  <StatusBadge
                    status={entry.outcome === 'TARGET_HIT' ? 'UP' : entry.outcome === 'STOP_HIT' ? 'UNREACHABLE' : 'DELAYED'}
                    label={entry.outcome}
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="metric-meta mono">
                    {entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : ''}
                  </span>
                  <button type="button" className="icon-btn" aria-label="Delete journal entry" onClick={() => handleDelete(entry._id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gap: 6, fontSize: 13.5 }}>
                <div><strong>Observations:</strong> {entry.observations}</div>
                <div><strong>Reasoning:</strong> {entry.reasoning}</div>
                {entry.lessonsLearned && (
                  <div style={{ color: 'var(--accent-primary)' }}>
                    <strong>Lessons Learned:</strong> {entry.lessonsLearned}
                  </div>
                )}
              </div>

              {entry.snapshot && (
                <div className="mono" style={{ marginTop: 10, padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', fontSize: 12, color: 'var(--text-secondary)', display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                  {entry.snapshot.entry && <span>Entry: {entry.snapshot.entry}</span>}
                  {entry.snapshot.stopLoss && <span>SL: {entry.snapshot.stopLoss}</span>}
                  {entry.snapshot.target && <span>Target: {entry.snapshot.target}</span>}
                  {entry.snapshot.riskReward && <span>R/R: {entry.snapshot.riskReward}</span>}
                  {entry.snapshot.ema20 && <span>EMA20: {entry.snapshot.ema20}</span>}
                  {entry.snapshot.rsi && <span>RSI: {entry.snapshot.rsi}</span>}
                  {entry.snapshot.volumeAnalysis && <span>Vol: {entry.snapshot.volumeAnalysis}</span>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
