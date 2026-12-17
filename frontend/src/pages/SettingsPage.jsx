import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  Moon,
  Palette,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { StatusBadge } from '../components/Common/StatusBadge';
import { ErrorBanner } from '../components/Common/FeedbackStates';
import { useAuth } from '../hooks/AuthContext';
import {
  changeUserPassword,
  clearMarketDataSettings,
  createApiKey,
  deleteApiKey,
  exportUserAccountData,
  fetchApiKeys,
  fetchMarketDataSettings,
  revokeApiKey,
  saveMarketDataSettings,
  testMarketDataSettings,
  verifyApiKey,
} from '../services/api';

const ALL_SCOPES = [
  { id: 'stocks:read', label: 'Stocks & Quotes' },
  { id: 'analysis:run', label: 'Indicators & S/R' },
  { id: 'calculators:run', label: 'Risk Calculators' },
  { id: 'trading:write', label: 'Paper Trading & Journal' },
];

export function SettingsPage({ theme, onSetTheme, health, onRefreshHealth }) {
  const [activeTab, setActiveTab] = useState('market-data');
  const { user, logout, deleteAccount } = useAuth();
  const navigate = useNavigate();

  // --- 4. Account & Privacy state ---
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountNotice, setAccountNotice] = useState(null);
  const [accountError, setAccountError] = useState(null);

  // --- 1. Market Data Provider (BYOK) state ---
  const [mdSettings, setMdSettings] = useState(null);
  const [providerId, setProviderId] = useState('alphavantage');
  const [providerKeyInput, setProviderKeyInput] = useState('');
  const [mdBusy, setMdBusy] = useState(false);
  const [mdNotice, setMdNotice] = useState(null);
  const [mdError, setMdError] = useState(null);

  // --- 2. TradeWise Pro Client API Keys state ---
  const [apiKeys, setApiKeys] = useState([]);
  const [keyName, setKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState(['stocks:read', 'analysis:run', 'calculators:run']);
  const [expiresInDays, setExpiresInDays] = useState('90');
  const [newlyGeneratedKey, setNewlyGeneratedKey] = useState(null);
  const [copied, setCopied] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState(null);
  const [keysError, setKeysError] = useState(null);
  const [creatingKey, setCreatingKey] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const mdRes = await fetchMarketDataSettings();
      setMdSettings(mdRes.data);
      if (mdRes.data?.savedConfig?.providerId && mdRes.data.savedConfig.providerId !== 'unconfigured') {
        setProviderId(mdRes.data.savedConfig.providerId);
      } else if (mdRes.data?.activeStatus?.providerId && mdRes.data.activeStatus.providerId !== 'unconfigured') {
        setProviderId(mdRes.data.activeStatus.providerId);
      }
    } catch {
      // ignore if backend offline
    }

    try {
      const keysRes = await fetchApiKeys();
      setApiKeys(keysRes.data?.keys || []);
      setKeysError(null);
    } catch (err) {
      setKeysError(err?.response?.data?.message || null);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveProvider = async (e) => {
    e.preventDefault();
    setMdBusy(true);
    setMdError(null);
    setMdNotice(null);
    try {
      const res = await saveMarketDataSettings({
        providerId,
        apiKey: providerKeyInput,
      });
      setMdNotice(res.data.message);
      setProviderKeyInput('');
      await loadAll();
      if (onRefreshHealth) onRefreshHealth();
    } catch (err) {
      setMdError(err?.response?.data?.message || 'Unable to save market-data API key.');
    } finally {
      setMdBusy(false);
    }
  };

  const handleTestProvider = async () => {
    setMdBusy(true);
    setMdError(null);
    setMdNotice(null);
    try {
      const res = await testMarketDataSettings({
        providerId,
        apiKey: providerKeyInput || undefined,
      });
      if (res.data.passed) {
        setMdNotice(res.data.message);
      } else {
        setMdError(res.data.message);
      }
      await loadAll();
    } catch (err) {
      setMdError(err?.response?.data?.message || 'Connection test failed.');
    } finally {
      setMdBusy(false);
    }
  };

  const handleClearProvider = async () => {
    setMdBusy(true);
    setMdError(null);
    setMdNotice(null);
    try {
      const res = await clearMarketDataSettings();
      setMdNotice(res.data.message);
      await loadAll();
      if (onRefreshHealth) onRefreshHealth();
    } catch (err) {
      setMdError(err?.response?.data?.message || 'Unable to remove saved provider key.');
    } finally {
      setMdBusy(false);
    }
  };

  const toggleScope = (scopeId) => {
    setSelectedScopes((prev) =>
      prev.includes(scopeId) ? prev.filter((s) => s !== scopeId) : [...prev, scopeId]
    );
  };

  const handleGenerateKey = async (e) => {
    e.preventDefault();
    setCreatingKey(true);
    setKeysError(null);
    setVerifyMessage(null);
    try {
      const res = await createApiKey({
        name: keyName,
        scopes: selectedScopes,
        expiresInDays,
      });
      setNewlyGeneratedKey(res.data);
      setKeyName('');
      setCopied(false);
      await loadAll();
    } catch (err) {
      setKeysError(err?.response?.data?.message || 'Unable to generate API key.');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleCopyKey = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // clipboard blocked
    }
  };

  const handleVerifyGeneratedKey = async () => {
    if (!newlyGeneratedKey?.apiKey) return;
    setVerifyMessage(null);
    try {
      const res = await verifyApiKey(newlyGeneratedKey.apiKey);
      setVerifyMessage(
        `Verified! Key "${res.data.name}" authenticated cleanly (usage count: ${res.data.usageCount}).`
      );
      await loadAll();
    } catch (err) {
      setKeysError(err?.response?.data?.message || 'API key verification failed.');
    }
  };

  const handleRevoke = async (id) => {
    try {
      await revokeApiKey(id);
      await loadAll();
    } catch (err) {
      setKeysError(err?.response?.data?.message || 'Unable to revoke API key.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteApiKey(id);
      await loadAll();
    } catch (err) {
      setKeysError(err?.response?.data?.message || 'Unable to delete API key.');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setAccountBusy(true);
    setAccountError(null);
    setAccountNotice(null);
    try {
      const res = await changeUserPassword({ currentPassword, newPassword });
      setAccountNotice(res.data?.message || 'Password updated securely.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setAccountError(err?.response?.data?.message || 'Unable to update password.');
    } finally {
      setAccountBusy(false);
    }
  };

  const handleExportMyData = async () => {
    setAccountBusy(true);
    setAccountError(null);
    setAccountNotice(null);
    try {
      const res = await exportUserAccountData();
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'tradewise-pro-account-data.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setAccountNotice('Your personal account data export has been downloaded.');
    } catch (err) {
      setAccountError(err?.response?.data?.message || 'Unable to export account data.');
    } finally {
      setAccountBusy(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setAccountBusy(true);
    setAccountError(null);
    setAccountNotice(null);
    try {
      await deleteAccount(deletePassword);
      setDeletePassword('');
      navigate('/');
    } catch (err) {
      setAccountError(err?.response?.data?.message || 'Unable to delete account.');
    } finally {
      setAccountBusy(false);
    }
  };

  const activeMd = mdSettings?.activeStatus;
  const activeKeyCount = apiKeys.filter((k) => k.status === 'ACTIVE').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Organize market-data providers, generate client API keys, and customize your workspace.
          </p>
        </div>
      </div>

      {/* Clean Segmented Tabs */}
      <div className="tab-strip" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'market-data'}
          className={`tab-btn ${activeTab === 'market-data' ? 'active' : ''}`}
          onClick={() => setActiveTab('market-data')}
        >
          <Globe size={15} />
          Market Data Provider
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'api-keys'}
          className={`tab-btn ${activeTab === 'api-keys' ? 'active' : ''}`}
          onClick={() => setActiveTab('api-keys')}
        >
          <KeyRound size={15} />
          Client API Keys ({activeKeyCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'appearance'}
          className={`tab-btn ${activeTab === 'appearance' ? 'active' : ''}`}
          onClick={() => setActiveTab('appearance')}
        >
          <Palette size={15} />
          Appearance &amp; System
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'account'}
          className={`tab-btn ${activeTab === 'account' ? 'active' : ''}`}
          onClick={() => setActiveTab('account')}
        >
          <UserCheck size={15} />
          Account &amp; Privacy
        </button>
      </div>

      {/* TAB 1: Market Data Provider (BYOK) */}
      {activeTab === 'market-data' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Globe size={16} color="var(--accent-primary)" />
              Authorised Market-Data Provider (Encrypted BYOK)
            </h2>
            <StatusBadge
              status={activeMd?.configured ? 'UP' : 'DEGRADED'}
              label={
                activeMd?.configured
                  ? `${activeMd.providerName} (${activeMd.maskedKey || 'Active'})`
                  : 'Not Configured'
              }
            />
          </div>

          <p className="metric-meta" style={{ marginTop: 0, lineHeight: 1.65 }}>
            Paste your authorised vendor key below to encrypt it with <strong>AES-256-GCM</strong>{' '}
            in MongoDB and activate live quotes, candlestick charts, indicators, and company
            fundamentals <strong>immediately without editing .env or restarting Docker</strong>.
          </p>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
            <a
              href="https://www.alphavantage.co/support/#api-key"
              target="_blank"
              rel="noreferrer"
              className="chip-btn"
              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              Get Free Alpha Vantage Key (BSE + US) <ExternalLink size={12} />
            </a>
            <a
              href="https://twelvedata.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="chip-btn"
              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              Get Twelve Data Key (NSE/BSE/Global) <ExternalLink size={12} />
            </a>
          </div>

          {mdError && <ErrorBanner message={mdError} />}
          {mdNotice && (
            <div
              style={{
                padding: '11px 14px',
                borderRadius: 10,
                background: 'var(--bullish-soft)',
                color: 'var(--bullish)',
                fontSize: 13,
                marginBottom: 16,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <CheckCircle2 size={16} />
              <span>{mdNotice}</span>
            </div>
          )}

          <form onSubmit={handleSaveProvider} style={{ display: 'grid', gap: 14 }}>
            <div className="form-grid">
              <label className="form-field">
                <span>Provider</span>
                <select
                  className="input-sm"
                  value={providerId}
                  onChange={(e) => setProviderId(e.target.value)}
                >
                  <option value="alphavantage">Alpha Vantage (Free BSE + US)</option>
                  <option value="twelvedata">Twelve Data (NSE / BSE / Intraday)</option>
                </select>
              </label>

              <label className="form-field">
                <span>Provider API Key</span>
                <input
                  type="password"
                  className="input-sm mono"
                  placeholder={
                    activeMd?.maskedKey
                      ? `Saved: ${activeMd.maskedKey} (enter new key to replace)`
                      : 'Paste your Alpha Vantage or Twelve Data API key...'
                  }
                  value={providerKeyInput}
                  onChange={(e) => setProviderKeyInput(e.target.value)}
                  required={!activeMd?.configured}
                />
              </label>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="submit" className="btn-primary" disabled={mdBusy || !providerKeyInput.trim()}>
                <ShieldCheck size={14} /> Save &amp; Activate Key
              </button>
              <button type="button" className="icon-btn" onClick={handleTestProvider} disabled={mdBusy}>
                Test Connection
              </button>
              {mdSettings?.savedConfig && (
                <button type="button" className="icon-btn" onClick={handleClearProvider} disabled={mdBusy}>
                  <Trash2 size={14} /> Remove Saved Key
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: Client API Keys */}
      {activeTab === 'api-keys' && (
        <div style={{ display: 'grid', gap: 20 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <KeyRound size={16} color="var(--accent-primary)" />
                Generate TradeWise Pro Client API Key
              </h2>
              <StatusBadge status="HISTORICAL" label="SHA-256 Hashed" />
            </div>

            <p className="metric-meta" style={{ marginTop: 0, lineHeight: 1.6 }}>
              Issue scoped <code className="mono">twp_live_...</code> keys so clients, mobile apps,
              or scripts can authenticate against your TradeWise Pro REST APIs using the{' '}
              <code className="mono">X-API-Key</code> header.
            </p>

            {keysError && <ErrorBanner message={keysError} />}

            <form onSubmit={handleGenerateKey}>
              <div className="form-grid" style={{ marginBottom: 14 }}>
                <label className="form-field">
                  <span>Client / Application Name</span>
                  <input
                    type="text"
                    className="input-sm"
                    placeholder="e.g., Client Mobile App, Analytics Script"
                    value={keyName}
                    onChange={(e) => setKeyName(e.target.value)}
                    required
                    minLength={2}
                  />
                </label>

                <label className="form-field">
                  <span>Key Expiration</span>
                  <select
                    className="input-sm"
                    value={expiresInDays}
                    onChange={(e) => setExpiresInDays(e.target.value)}
                  >
                    <option value="30">30 Days</option>
                    <option value="90">90 Days (Recommended)</option>
                    <option value="365">1 Year</option>
                    <option value="never">Never Expires</option>
                  </select>
                </label>
              </div>

              <div style={{ marginBottom: 16 }}>
                <div className="metric-meta" style={{ fontWeight: 600, marginBottom: 8 }}>
                  Allowed Scopes:
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {ALL_SCOPES.map((sc) => {
                    const active = selectedScopes.includes(sc.id);
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        className={active ? 'btn-primary' : 'icon-btn'}
                        onClick={() => toggleScope(sc.id)}
                      >
                        {active && <Check size={13} />} {sc.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button type="submit" className="btn-primary" disabled={creatingKey || selectedScopes.length === 0}>
                <Plus size={14} /> {creatingKey ? 'Generating...' : 'Generate API Key'}
              </button>
            </form>

            {newlyGeneratedKey && (
              <div
                style={{
                  marginTop: 18,
                  padding: 16,
                  borderRadius: 12,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--bullish)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  <strong style={{ color: 'var(--bullish)' }}>
                    Key Created — Copy Now (Shown Once Only)
                  </strong>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => handleCopyKey(newlyGeneratedKey.apiKey)}
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? 'Copied!' : 'Copy Key'}
                    </button>
                    <button type="button" className="icon-btn" onClick={handleVerifyGeneratedKey}>
                      Test Key Live
                    </button>
                  </div>
                </div>
                <code className="formula-code mono" style={{ wordBreak: 'break-all' }}>
                  {newlyGeneratedKey.apiKey}
                </code>
                <code className="formula-code mono" style={{ fontSize: 12, marginBottom: 0 }}>
                  {`curl -H "X-API-Key: ${newlyGeneratedKey.apiKey}" http://localhost:5000/api/virtual-trades`}
                </code>
                {verifyMessage && (
                  <div style={{ color: 'var(--bullish)', fontSize: 13, marginTop: 10, fontWeight: 500 }}>
                    {verifyMessage}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="card-title">Issued Client Keys</h2>
              <span className="metric-meta">{apiKeys.length} total</span>
            </div>
            {apiKeys.length === 0 ? (
              <div style={{ padding: 24 }} className="metric-meta">
                No client API keys generated yet. Create one above to enable external API access.
              </div>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Prefix</th>
                      <th>Scopes</th>
                      <th>Status</th>
                      <th>Usage</th>
                      <th>Expires</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {apiKeys.map((k) => (
                      <tr key={k._id}>
                        <td style={{ fontWeight: 600 }}>{k.name}</td>
                        <td className="mono">{k.keyPrefix}••••</td>
                        <td>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {(k.scopes || []).map((s) => (
                              <span key={s} className="phase-chip mono">
                                {s}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td>
                          <StatusBadge
                            status={k.status === 'ACTIVE' ? 'UP' : 'UNREACHABLE'}
                            label={k.status}
                          />
                        </td>
                        <td className="mono">{k.usageCount || 0} calls</td>
                        <td className="mono" style={{ fontSize: 12 }}>
                          {k.expiresAt ? new Date(k.expiresAt).toLocaleDateString() : 'Never'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {k.status === 'ACTIVE' && (
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ marginRight: 6 }}
                              onClick={() => handleRevoke(k._id)}
                            >
                              <Ban size={13} /> Revoke
                            </button>
                          )}
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => handleDelete(k._id)}
                            aria-label="Delete key"
                          >
                            <Trash2 size={13} />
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
      )}

      {/* TAB 3: Appearance & Service Connectivity */}
      {activeTab === 'appearance' && (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Color Theme</h2>
            </div>
            <p className="metric-meta" style={{ marginTop: 0, marginBottom: 16 }}>
              Switch between calm Obsidian &amp; Sage-Teal dark mode or Warm Porcelain &amp; Pine
              light mode.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`theme-card ${theme === 'dark' ? 'active' : ''}`}
                onClick={() => onSetTheme('dark')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                  <Moon size={15} /> Obsidian &amp; Teal
                </div>
                <div className="theme-swatches">
                  <span className="swatch-dot" style={{ background: '#0c0f12' }} />
                  <span className="swatch-dot" style={{ background: '#14181e' }} />
                  <span className="swatch-dot" style={{ background: '#2dd4bf' }} />
                  <span className="swatch-dot" style={{ background: '#e5b869' }} />
                </div>
                <span className="metric-meta">Calm low-glare dark workspace</span>
              </button>

              <button
                type="button"
                className={`theme-card ${theme === 'light' ? 'active' : ''}`}
                onClick={() => onSetTheme('light')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                  <Sun size={15} /> Warm Porcelain &amp; Pine
                </div>
                <div className="theme-swatches">
                  <span className="swatch-dot" style={{ background: '#f6f5f1' }} />
                  <span className="swatch-dot" style={{ background: '#ffffff' }} />
                  <span className="swatch-dot" style={{ background: '#0f766e' }} />
                  <span className="swatch-dot" style={{ background: '#b47d2b' }} />
                </div>
                <span className="metric-meta">Soft editorial daylight canvas</span>
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Live Service Diagnostics</h2>
              <button type="button" className="icon-btn" onClick={onRefreshHealth}>
                <RefreshCw size={14} /> Re-check
              </button>
            </div>
            <div style={{ display: 'grid', gap: 12, fontSize: 13.5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Platform API</span>
                <StatusBadge status={health ? 'UP' : 'UNREACHABLE'} label={health ? 'Online' : 'Offline'} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Data Storage</span>
                <StatusBadge
                  status={health?.components?.mongodb?.status || 'DISCONNECTED'}
                  label={health?.components?.mongodb?.status === 'CONNECTED' ? 'Connected' : 'Offline'}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Analytics Engine</span>
                <StatusBadge
                  status={health?.components?.javaCalculationEngine?.status || 'UNREACHABLE'}
                  label={health?.components?.javaCalculationEngine?.status === 'UP' ? 'Online' : 'Offline'}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Market Data Feed</span>
                <StatusBadge
                  status={activeMd?.configured ? 'UP' : 'DEGRADED'}
                  label={activeMd?.configured ? activeMd.providerName : 'Not Configured'}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Account, Data Export & Permanent Account Deletion (App Store & Play Store Compliance) */}
      {activeTab === 'account' && (
        <div style={{ display: 'grid', gap: 20 }}>
          {accountError && <ErrorBanner message={accountError} />}
          {accountNotice && (
            <div
              style={{
                padding: '11px 14px',
                borderRadius: 10,
                background: 'var(--bullish-soft)',
                color: 'var(--bullish)',
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <CheckCircle2 size={16} />
              <span>{accountNotice}</span>
            </div>
          )}

          {!user ? (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">
                  <UserCheck size={16} color="var(--accent-primary)" />
                  Sign In to Manage Your Account
                </h2>
              </div>
              <p className="metric-meta" style={{ marginTop: 0, lineHeight: 1.65 }}>
                Sign in to update your password, download a full copy of your TradeWise Pro data,
                or permanently delete your account.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link to="/auth" className="btn-primary" style={{ textDecoration: 'none' }}>
                  Sign In / Register
                </Link>
                <Link to="/privacy" className="icon-btn" style={{ textDecoration: 'none' }}>
                  Privacy Policy
                </Link>
                <Link to="/support" className="icon-btn" style={{ textDecoration: 'none' }}>
                  Help &amp; Support
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="grid-2">
                <div className="card">
                  <div className="card-header">
                    <h2 className="card-title">
                      <UserCheck size={16} color="var(--accent-primary)" />
                      Profile &amp; Data Export
                    </h2>
                    <StatusBadge status="UP" label="Signed In" />
                  </div>
                  <div style={{ display: 'grid', gap: 8, fontSize: 13.5, marginBottom: 16 }}>
                    <div>
                      <strong>Name:</strong> {user.name}
                    </div>
                    <div>
                      <strong>Email:</strong> <span className="mono">{user.email}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={handleExportMyData}
                      disabled={accountBusy}
                    >
                      <Download size={14} /> Export My Data (JSON)
                    </button>
                    <button type="button" className="icon-btn" onClick={logout}>
                      Sign Out
                    </button>
                  </div>
                </div>

                <form className="card" onSubmit={handleChangePassword}>
                  <div className="card-header">
                    <h2 className="card-title">
                      <Lock size={16} color="var(--accent-secondary)" />
                      Change Password
                    </h2>
                  </div>
                  <div style={{ display: 'grid', gap: 12 }}>
                    <label className="form-field">
                      <span>Current Password</span>
                      <input
                        type="password"
                        className="input-sm"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        required
                      />
                    </label>
                    <label className="form-field">
                      <span>New Password</span>
                      <input
                        type="password"
                        className="input-sm"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        minLength={8}
                        placeholder="At least 8 characters with letters & numbers"
                      />
                    </label>
                    <button type="submit" className="btn-primary" disabled={accountBusy}>
                      Update Password
                    </button>
                  </div>
                </form>
              </div>

              <form
                className="card"
                onSubmit={handleDeleteAccount}
                style={{ borderLeft: '3px solid var(--bearish)' }}
              >
                <div className="card-header">
                  <h2 className="card-title" style={{ color: 'var(--bearish)' }}>
                    <Trash2 size={16} color="var(--bearish)" />
                    Permanently Delete Account &amp; All Data
                  </h2>
                </div>
                <p className="metric-meta" style={{ marginTop: 0, lineHeight: 1.65 }}>
                  This immediately and permanently deletes your TradeWise Pro profile, virtual
                  paper trades, trading journals, watchlists, saved analyses, learning progress,
                  and issued API keys. This action cannot be undone.
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="password"
                    className="input-sm"
                    style={{ minWidth: 240 }}
                    placeholder="Confirm account password..."
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    required
                  />
                  <button
                    type="submit"
                    className="icon-btn"
                    style={{
                      color: 'var(--bearish)',
                      borderColor: 'var(--bearish)',
                    }}
                    disabled={accountBusy || !deletePassword}
                  >
                    <Trash2 size={14} /> Permanently Delete Account
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
