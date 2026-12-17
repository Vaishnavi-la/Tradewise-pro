import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import * as Icons from 'lucide-react';
import { NAV_GROUPS } from '../../utils/navigation';
import { TradeWiseLogo } from '../Common/TradeWiseLogo';

export function Sidebar({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  return (
    <>
      <div className={`sidebar-backdrop ${isOpen ? 'open' : ''}`} onClick={onClose} />
      <aside
        className={`sidebar ${isOpen ? 'open' : ''}`}
        aria-label="Full navigation drawer"
        aria-hidden={!isOpen}
      >
        <div className="sidebar-brand">
          <NavLink to="/" className="brand-mark" onClick={onClose}>
            <TradeWiseLogo size={34} />
            <div>
              <div className="brand-title">TradeWise Pro</div>
              <div className="brand-sub">All Modules &amp; Tools</div>
            </div>
          </NavLink>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <Icons.X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_GROUPS.map((section) => (
            <div key={section.group} className="nav-group">
              <div className="nav-group-label">{section.group}</div>
              {section.items.map((item) => {
                const IconComponent = Icons[item.icon] || Icons.Circle;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                    onClick={onClose}
                  >
                    <span className="nav-link-left">
                      <IconComponent size={16} />
                      <span>{item.label}</span>
                    </span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <NavLink
          to="/terms"
          className={({ isActive }) => `sidebar-footer ${isActive ? 'active' : ''}`}
          style={{ textDecoration: 'none' }}
          onClick={onClose}
        >
          <Icons.ShieldCheck size={14} color="var(--accent-primary)" />
          <span>Terms &amp; Risk Disclosures</span>
        </NavLink>
      </aside>
    </>
  );
}
