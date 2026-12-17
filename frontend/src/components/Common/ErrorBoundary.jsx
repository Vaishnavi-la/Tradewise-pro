import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error) {
    // Keep console diagnostic for developers without exposing raw stack traces to end-users
    if (import.meta.env.DEV) {
      console.error('[TradeWise Pro ErrorBoundary]', error);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '60vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <div className="card" style={{ maxWidth: 460, textAlign: 'center', padding: 32 }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
              <ShieldAlert size={36} color="var(--accent-secondary)" />
            </div>
            <h2 style={{ margin: '0 0 8px', fontSize: 19 }}>Something went wrong</h2>
            <p className="metric-meta" style={{ margin: '0 0 20px', lineHeight: 1.6 }}>
              This view encountered a temporary issue. Your saved data is safe.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn-primary" onClick={this.handleReset}>
                <RefreshCw size={14} /> Try Again
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  window.location.href = '/';
                }}
              >
                Return to Overview
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
