import React from 'react';
import { Link } from 'react-router-dom';
import { Database, Lock, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import { StatusBadge } from '../components/Common/StatusBadge';

export function PrivacyPolicyPage() {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Privacy Policy</h1>
          <p className="page-subtitle">
            How TradeWise Pro collects, encrypts, uses, exports, and permanently deletes your
            account data across web, iOS, and Android.
          </p>
        </div>
        <StatusBadge status="UP" label="App Store & Play Store Compliant" />
      </div>

      <div style={{ display: 'grid', gap: 18 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Database size={16} color="var(--accent-primary)" />
              1. Data We Collect
            </h2>
          </div>
          <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.75 }}>
            <li>
              <strong>Account Information:</strong> Name and email address when you voluntarily
              register for an account. Passwords are salted and hashed with bcrypt (12 rounds) and
              never stored in plaintext.
            </li>
            <li>
              <strong>Workspace Records:</strong> Simulated virtual paper trades, trading journal
              entries, saved stock analyses, watchlists, and learning progress that you create.
            </li>
            <li>
              <strong>Optional Provider Keys:</strong> If you add your own Alpha Vantage or Twelve
              Data key in Settings, it is encrypted at rest using AES-256-GCM.
            </li>
            <li>
              <strong>Zero Brokerage or Banking Data:</strong> TradeWise Pro never connects to real
              brokerage accounts, bank accounts, UPI, or credit cards inside the analytical workspace.
            </li>
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <ShieldCheck size={16} color="var(--bullish)" />
              2. No Ad Tracking &amp; No Selling of Personal Data
            </h2>
          </div>
          <p className="metric-meta" style={{ fontSize: 13.5, lineHeight: 1.65, margin: 0 }}>
            TradeWise Pro does <strong>not</strong> sell your personal information, does{' '}
            <strong>not</strong> run third-party advertising trackers, and does <strong>not</strong>{' '}
            track you across other apps or websites (aligned with Apple App Tracking Transparency
            and Google Play Data Safety standards).
          </p>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Lock size={16} color="var(--accent-secondary)" />
              3. Security &amp; Encryption Standards
            </h2>
          </div>
          <p className="metric-meta" style={{ fontSize: 13.5, lineHeight: 1.65, margin: 0 }}>
            All communication between the mobile/web client and the production API uses HTTPS/TLS
            encryption. Authentication uses signed JWT tokens, client API keys are stored solely as
            SHA-256 cryptographic hashes, and saved vendor keys use authenticated AES-256-GCM
            encryption.
          </p>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <UserCheck size={16} color="var(--accent-primary)" />
              4. Data Portability &amp; Export
            </h2>
          </div>
          <p className="metric-meta" style={{ fontSize: 13.5, lineHeight: 1.65, margin: 0 }}>
            Signed-in users can export a complete machine-readable JSON copy of their profile,
            virtual trades, trading journal, watchlist, and learning progress at any time from{' '}
            <Link to="/settings" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
              Settings → Account &amp; Privacy
            </Link>
            , and export trading journals to CSV directly from the Trading Journal page.
          </p>
        </div>

        <div className="card" style={{ borderLeft: '3px solid var(--bearish)' }}>
          <div className="card-header">
            <h2 className="card-title">
              <Trash2 size={16} color="var(--bearish)" />
              5. Permanent Account &amp; Data Deletion
            </h2>
          </div>
          <p className="metric-meta" style={{ fontSize: 13.5, lineHeight: 1.65, margin: 0 }}>
            You can permanently delete your TradeWise Pro account and immediately erase all
            associated virtual trades, journal records, watchlists, saved analyses, API keys, and
            profile data directly inside the app under{' '}
            <Link to="/settings" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
              Settings → Account &amp; Privacy → Delete Account
            </Link>
            . Deletion is immediate and irreversible. For questions, visit our{' '}
            <Link to="/support" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
              Support &amp; Contact
            </Link>{' '}
            page.
          </p>
        </div>
      </div>
    </div>
  );
}
