import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { Footer } from './Footer';
import { MobileBottomNav } from './MobileBottomNav';
import { OfflineBanner } from '../Common/OfflineBanner';

export function DashboardLayout({ theme, onToggleTheme, health, onRefreshHealth, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-area">
        <TopBar
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenSidebar={() => setSidebarOpen((prev) => !prev)}
          health={health}
          onRefreshHealth={onRefreshHealth}
        />
        <OfflineBanner />
        <main className="page-content">{children}</main>
        <Footer />
        <MobileBottomNav />
      </div>
    </div>
  );
}
