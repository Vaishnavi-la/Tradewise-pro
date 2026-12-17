import React from 'react';
import { NavLink } from 'react-router-dom';
import { Activity, Briefcase, LayoutDashboard, Search, Settings } from 'lucide-react';

const MOBILE_TABS = [
  { path: '/', label: 'Home', icon: LayoutDashboard },
  { path: '/search', label: 'Search', icon: Search },
  { path: '/analysis', label: 'Analyze', icon: Activity },
  { path: '/virtual-trading', label: 'Paper', icon: Briefcase },
  { path: '/settings', label: 'Settings', icon: Settings },
];

export function MobileBottomNav() {
  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      {MOBILE_TABS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) => `mobile-tab-link ${isActive ? 'active' : ''}`}
          >
            <Icon size={19} />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
