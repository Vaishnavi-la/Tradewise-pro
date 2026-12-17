import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, HelpCircle, LifeBuoy, Mail, ShieldCheck } from 'lucide-react';
import { StatusBadge } from '../components/Common/StatusBadge';

export function SupportPage() {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Help &amp; Support</h1>
          <p className="page-subtitle">
            Answers to common questions, account data deletion instructions, and customer support
            for TradeWise Pro users on web, Android, and iOS.
          </p>
        </div>
        <StatusBadge status="UP" label="Support Centre" />
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Mail size={16} color="var(--accent-primary)" />
              Contact Support
            </h2>
          </div>
          <p className="metric-meta" style={{ marginTop: 0, lineHeight: 1.65 }}>
            Need help with your account, market-data configuration, subscription billing, or bug
            reports? Reach out to our support team and include your app version and device platform.
          </p>
          <div style={{ display: 'grid', gap: 8, fontSize: 13.5 }}>
            <div>
              <strong>Support Email:</strong>{' '}
              <span className="mono" style={{ color: 'var(--accent-primary)' }}>
                support@tradewisepro.app
              </span>
            </div>
            <div>
              <strong>Response Window:</strong> Within 1–2 business days
            </div>
            <div>
              <strong>App Version:</strong> <span className="mono">1.0.0</span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <LifeBuoy size={16} color="var(--accent-secondary)" />
              Quick Self-Service Links
            </h2>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            <Link to="/settings" className="icon-btn" style={{ justifyContent: 'space-between', textDecoration: 'none' }}>
              <span>Manage Market-Data Key, API Keys &amp; Account Deletion</span>
              <span>→</span>
            </Link>
            <Link to="/privacy" className="icon-btn" style={{ justifyContent: 'space-between', textDecoration: 'none' }}>
              <span>Read Privacy Policy &amp; Data Safety Details</span>
              <span>→</span>
            </Link>
            <Link to="/terms" className="icon-btn" style={{ justifyContent: 'space-between', textDecoration: 'none' }}>
              <span>View Terms &amp; Financial Risk Disclosures</span>
              <span>→</span>
            </Link>
            <Link to="/learning" className="icon-btn" style={{ justifyContent: 'space-between', textDecoration: 'none' }}>
              <span>Open Swing-Trading Learning Centre</span>
              <span>→</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <HelpCircle size={16} color="var(--accent-primary)" />
            Frequently Asked Questions
          </h2>
        </div>

        <div style={{ display: 'grid', gap: 18 }}>
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: 14.5 }}>
              Does TradeWise Pro execute real stock trades or connect to my broker?
            </h3>
            <p className="metric-meta" style={{ margin: 0, lineHeight: 1.65 }}>
              No. TradeWise Pro is strictly an analytical, technical-indicator, risk-management, and
              simulated paper-trading education platform. It never connects to live brokerages or
              executes real orders.
            </p>
          </div>

          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: 14.5 }}>
              Why do some financial metrics show “—” (Not Available)?
            </h3>
            <p className="metric-meta" style={{ margin: 0, lineHeight: 1.65 }}>
              TradeWise Pro never fabricates or substitutes missing financial disclosures with zero.
              If an exchange or market-data provider does not disclose a figure for a company, it is
              explicitly marked unavailable.
            </p>
          </div>

          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: 14.5 }}>
              How do I export or permanently delete my account and data?
            </h3>
            <p className="metric-meta" style={{ margin: 0, lineHeight: 1.65 }}>
              Sign in and open{' '}
              <Link to="/settings" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                Settings → Account &amp; Privacy
              </Link>
              . You can download all your data in JSON format or permanently delete your account and
              every associated record immediately.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', paddingTop: 6 }}>
            <Link to="/formulas" className="chip-btn" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <BookOpen size={13} /> Formula Reference
            </Link>
            <Link to="/privacy" className="chip-btn" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={13} /> Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
