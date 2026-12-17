import React from 'react';
import { Info } from 'lucide-react';

export function LoadingState({ message = 'Loading data...' }) {
  return (
    <div className="state-box" role="status" aria-live="polite">
      <div className="spinner" />
      <p style={{ marginTop: 14, marginBottom: 0 }}>{message}</p>
    </div>
  );
}

/**
 * Calm, structured inline information block (replaces harsh red popup banners).
 */
export function ErrorBanner({ title = 'Action Needed', message, onRetry }) {
  return (
    <div className="info-notice-block" role="status">
      <div className="info-notice-content">
        <Info size={18} color="var(--accent-secondary)" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <div className="info-notice-title">{title}</div>
          <div className="info-notice-message">{message}</div>
        </div>
      </div>
      {onRetry && (
        <button type="button" className="icon-btn" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, description, badge, children }) {
  return (
    <div className="state-box">
      <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--accent-primary)' }}>
        {icon}
      </div>
      <h3>{title}</h3>
      {badge && <div style={{ marginBottom: 12 }}>{badge}</div>}
      <p>{description}</p>
      {children}
    </div>
  );
}
