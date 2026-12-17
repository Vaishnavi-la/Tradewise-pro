import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, UserPlus } from 'lucide-react';
import { useAuth } from '../hooks/AuthContext';
import { ErrorBanner } from '../components/Common/FeedbackStates';

export function AuthPage() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register(name, email, password);
      } else {
        await login(email, password);
      }
      navigate('/');
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Authentication request failed. Ensure MongoDB and Express backend are running.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 460, margin: '24px auto' }}>
      <div className="card">
        <div className="card-header">
          <h1 className="card-title" style={{ fontSize: 18 }}>
            {mode === 'login' ? <Lock size={18} color="var(--accent-primary)" /> : <UserPlus size={18} color="var(--bullish)" />}
            {mode === 'login' ? 'Sign In to TradeWise Pro' : 'Create TradeWise Pro Account'}
          </h1>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            className={mode === 'login' ? 'btn-primary' : 'icon-btn'}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'btn-primary' : 'icon-btn'}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            Register
          </button>
        </div>

        {error && <ErrorBanner message={error} />}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12 }}>
          {mode === 'register' && (
            <label className="form-field">
              <span>Full Name</span>
              <input
                type="text"
                className="input-sm"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                placeholder="Aarav Sharma"
              />
            </label>
          )}

          <label className="form-field">
            <span>Email Address</span>
            <input
              type="email"
              className="input-sm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="learner@example.com"
            />
          </label>

          <label className="form-field">
            <span>Password</span>
            <input
              type="password"
              className="input-sm"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              placeholder="At least 8 characters with letters & numbers"
            />
          </label>

          <button type="submit" className="btn-primary" style={{ justifyContent: 'center', marginTop: 4 }} disabled={submitting}>
            {submitting ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <p className="metric-meta" style={{ marginTop: 14, marginBottom: 0, lineHeight: 1.6 }}>
          By continuing, you acknowledge our{' '}
          <Link to="/terms" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
            Terms &amp; Risk Disclosures
          </Link>{' '}
          and{' '}
          <Link to="/privacy" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
            Privacy Policy
          </Link>
          . Passwords are salted and hashed with bcrypt (12 rounds).
        </p>
      </div>
    </div>
  );
}
