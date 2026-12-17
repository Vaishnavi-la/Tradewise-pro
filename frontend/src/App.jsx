import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from './components/Layout/DashboardLayout';
import { useTheme } from './hooks/useTheme';
import { useSystemHealth } from './hooks/useSystemHealth';
import { SelectedStockProvider } from './hooks/SelectedStockContext';
import { AuthProvider } from './hooks/AuthContext';
import { MarketOverviewPage } from './pages/MarketOverviewPage';
import { AuthPage } from './pages/AuthPage';
import { StockSearchPage } from './pages/StockSearchPage';
import { LiveAnalysisPage } from './pages/LiveAnalysisPage';
import { CandlestickChartPage } from './pages/CandlestickChartPage';
import { MovingAveragesPage } from './pages/MovingAveragesPage';
import { SupportResistancePage } from './pages/SupportResistancePage';
import { VolumeAnalysisPage } from './pages/VolumeAnalysisPage';
import { TechnicalIndicatorsPage } from './pages/TechnicalIndicatorsPage';
import { CompanyFundamentalsPage } from './pages/CompanyFundamentalsPage';
import { VirtualTradingPage } from './pages/VirtualTradingPage';
import { TradingJournalPage } from './pages/TradingJournalPage';
import { FormulaLibraryPage } from './pages/FormulaLibraryPage';
import { LearningCentrePage } from './pages/LearningCentrePage';
import { SettingsPage } from './pages/SettingsPage';
import { TermsPage } from './pages/TermsPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { SupportPage } from './pages/SupportPage';
import { ErrorBoundary } from './components/Common/ErrorBoundary';
import { EntryCalculatorPage } from './calculators/EntryCalculatorPage';
import { StopLossCalculatorPage } from './calculators/StopLossCalculatorPage';
import { TargetCalculatorPage } from './calculators/TargetCalculatorPage';
import { PositionSizingPage } from './calculators/PositionSizingPage';
import { RiskRewardPage } from './calculators/RiskRewardPage';
import { TradingCostGapSlippagePage } from './calculators/TradingCostGapSlippagePage';

export default function App() {
  const { theme, setTheme, toggleTheme } = useTheme();
  const { health, loading, error, refresh } = useSystemHealth();

  return (
    <BrowserRouter>
      <AuthProvider>
        <SelectedStockProvider>
          <DashboardLayout
            theme={theme}
            onToggleTheme={toggleTheme}
            health={health}
            onRefreshHealth={refresh}
          >
            <ErrorBoundary>
              <Routes>
                <Route
                  path="/"
                  element={
                    <MarketOverviewPage
                      health={health}
                      loading={loading}
                      error={error}
                      onRefresh={refresh}
                    />
                  }
                />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/search" element={<StockSearchPage />} />
                <Route path="/analysis" element={<LiveAnalysisPage theme={theme} />} />
                <Route path="/chart" element={<CandlestickChartPage theme={theme} />} />
                <Route path="/moving-averages" element={<MovingAveragesPage theme={theme} />} />
                <Route path="/support-resistance" element={<SupportResistancePage theme={theme} />} />
                <Route path="/volume" element={<VolumeAnalysisPage />} />
                <Route path="/indicators" element={<TechnicalIndicatorsPage theme={theme} />} />
                <Route path="/calculators/entry" element={<EntryCalculatorPage />} />
                <Route path="/calculators/stop-loss" element={<StopLossCalculatorPage />} />
                <Route path="/calculators/target" element={<TargetCalculatorPage />} />
                <Route path="/calculators/position-sizing" element={<PositionSizingPage />} />
                <Route path="/calculators/risk-reward" element={<RiskRewardPage />} />
                <Route path="/calculators/trading-cost" element={<TradingCostGapSlippagePage />} />
                <Route path="/virtual-trading" element={<VirtualTradingPage />} />
                <Route path="/journal" element={<TradingJournalPage />} />
                <Route path="/fundamentals" element={<CompanyFundamentalsPage theme={theme} />} />
                <Route path="/formulas" element={<FormulaLibraryPage />} />
                <Route path="/learning" element={<LearningCentrePage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/privacy" element={<PrivacyPolicyPage />} />
                <Route path="/support" element={<SupportPage />} />
                <Route
                  path="/settings"
                  element={
                    <SettingsPage
                      theme={theme}
                      onSetTheme={setTheme}
                      health={health}
                      onRefreshHealth={refresh}
                    />
                  }
                />
              </Routes>
            </ErrorBoundary>
          </DashboardLayout>
        </SelectedStockProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
