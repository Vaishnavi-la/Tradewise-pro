import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogIn, LogOut, Menu, Moon, Search, Sun, User } from 'lucide-react';
import { useAuth } from '../../hooks/AuthContext';
import { TradeWiseLogo } from '../Common/TradeWiseLogo';

const HEADER_LINKS = [
  { to: '/', label: 'Overview', end: true },
  { to: '/search', label: 'Markets' },
  { to: '/fundamentals', label: 'Fundamentals' },
  { to: '/calculators/position-sizing', label: 'Calculators' },
  { to: '/virtual-trading', label: 'Paper Trading' },
];

export function TopBar({ theme, onToggleTheme, onOpenSidebar }) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      navigate('/search');
      return;
    }
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="topbar-left">
          {/* App Logo positioned at the far-left header corner */}
          <Link to="/" className="brand-mark header-brand" aria-label="TradeWise Pro Home">
            <TradeWiseLogo size={34} />
            <span className="brand-title">TradeWise Pro</span>
          </Link>

          <button
            type="button"
            className="icon-btn nav-trigger-btn"
            onClick={onOpenSidebar}
            aria-label="Open full navigation menu"
            title="Browse all 20 modules"
          >
            <Menu size={16} />
            <span className="nav-trigger-label">Menu</span>
          </button>

          <nav className="header-nav" aria-label="Primary navigation">
            {HEADER_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `header-nav-link ${isActive ? 'active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="topbar-right">
          <form className="search-form header-search" onSubmit={handleSubmit} role="search">
            <Search size={15} color="var(--text-muted)" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ticker or company..."
              aria-label="Search company or stock symbol"
            />
          </form>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          {user ? (
            <button
              type="button"
              className="icon-btn"
              onClick={logout}
              title={`Signed in as ${user.email}. Click to sign out.`}
            >
              <User size={15} />
              <span>{user.name.split(' ')[0]}</span>
              <LogOut size={14} />
            </button>
          ) : (
            <Link to="/auth" className="btn-primary" style={{ textDecoration: 'none' }}>
              <LogIn size={14} />
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
