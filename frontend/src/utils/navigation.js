export const NAV_GROUPS = [
  {
    group: 'Market & Analysis',
    items: [
      { id: 1, path: '/', label: 'Market Overview', icon: 'LayoutDashboard', phase: 'Phase 1' },
      { id: 2, path: '/search', label: 'Stock Search', icon: 'Search', phase: 'Phase 3' },
      { id: 3, path: '/analysis', label: 'Live Stock Analysis', icon: 'Activity', phase: 'Phase 3 & 7' },
      { id: 4, path: '/chart', label: 'Candlestick Chart', icon: 'CandlestickChart', phase: 'Phase 4' },
      { id: 5, path: '/moving-averages', label: 'EMA & SMA Analysis', icon: 'TrendingUp', phase: 'Phase 4' },
      { id: 6, path: '/support-resistance', label: 'Support & Resistance', icon: 'Layers', phase: 'Phase 5' },
      { id: 7, path: '/volume', label: 'Volume Analysis', icon: 'BarChart3', phase: 'Phase 4' },
      { id: 8, path: '/indicators', label: 'Technical Indicators', icon: 'SlidersHorizontal', phase: 'Phase 5' },
    ],
  },
  {
    group: 'Trade Planning & Risk',
    items: [
      { id: 9, path: '/calculators/entry', label: 'Entry Price Calculator', icon: 'Crosshair', phase: 'Phase 6' },
      { id: 10, path: '/calculators/stop-loss', label: 'Stop-Loss Calculator', icon: 'ShieldAlert', phase: 'Phase 6' },
      { id: 11, path: '/calculators/target', label: 'Target Price Calculator', icon: 'Target', phase: 'Phase 6' },
      { id: 12, path: '/calculators/position-sizing', label: 'Position Sizing', icon: 'Scale', phase: 'Phase 6' },
      { id: 13, path: '/calculators/risk-reward', label: 'Risk/Reward Calculator', icon: 'Percent', phase: 'Phase 6' },
      { id: 14, path: '/calculators/trading-cost', label: 'Trading Cost Calculator', icon: 'Receipt', phase: 'Phase 6' },
    ],
  },
  {
    group: 'Portfolio & Research',
    items: [
      { id: 15, path: '/virtual-trading', label: 'Virtual Trading', icon: 'Briefcase', phase: 'Phase 8' },
      { id: 16, path: '/journal', label: 'Trading Journal', icon: 'BookOpen', phase: 'Phase 8' },
      { id: 17, path: '/fundamentals', label: 'Company Fundamentals', icon: 'Building2', phase: 'Phase 7' },
    ],
  },
  {
    group: 'Education & System',
    items: [
      { id: 18, path: '/formulas', label: 'Formula Library', icon: 'Sigma', phase: 'Phase 1' },
      { id: 19, path: '/learning', label: 'Learning Centre', icon: 'GraduationCap', phase: 'Phase 1' },
      { id: 20, path: '/settings', label: 'Settings', icon: 'Settings', phase: 'Phase 1' },
    ],
  },
];

export const FORMULAS = [
  {
    id: 'sma',
    category: 'Moving Averages',
    name: 'Simple Moving Average (SMA)',
    formula: 'SMA(n) = (Close₁ + Close₂ + ... + Closeₙ) / n',
    explanation:
      'Averages the last n closing prices with equal weight. Helps smooth out short-term price noise to observe trend direction.',
    engine: 'Java — SMAService (Phase 2)',
  },
  {
    id: 'ema',
    category: 'Moving Averages',
    name: 'Exponential Moving Average (EMA)',
    formula: 'Alpha = 2 / (n + 1);  EMA(t) = Close(t) × Alpha + EMA(t - 1) × (1 - Alpha)',
    explanation:
      'Gives higher weight to recent closing prices than SMA. Seeded with the initial n-period SMA so historical values stay mathematically consistent.',
    engine: 'Java — EMAService (Phase 2)',
  },
  {
    id: 'candle-geometry',
    category: 'Candlesticks',
    name: 'Candlestick Anatomy',
    formula: 'Range = High - Low | Body = |Close - Open| | Upper Wick = High - max(O,C) | Lower Wick = min(O,C) - Low',
    explanation:
      'Quantifies price dispersion and buying vs. selling pressure within a single time interval.',
    engine: 'Java — Phase 2 / Chart Layer',
  },
  {
    id: 'pivot-points',
    category: 'Support & Resistance',
    name: 'Traditional Pivot Points',
    formula: 'P = (H + L + C) / 3 | R1 = 2P - L | S1 = 2P - H | R2 = P + (H - L) | S2 = P - (H - L)',
    explanation:
      'Computes reference support and resistance zones from the prior completed session’s High, Low, and Close.',
    engine: 'Java — PivotPointService (Phase 2)',
  },
  {
    id: 'volume',
    category: 'Volume',
    name: 'Relative Volume & Volume Change %',
    formula: 'Relative Volume = Current Volume / Avg Volume | Vol Change % = ((Volₜ - Volₜ₋₁) / Volₜ₋₁) × 100',
    explanation:
      'Measures whether current trading participation is unusually high or low compared to its recent baseline.',
    engine: 'Java — VolumeAnalysisService (Phase 2)',
  },
  {
    id: 'atr-stop',
    category: 'Risk Management',
    name: 'ATR-Based Stop-Loss (Long)',
    formula: 'Stop-Loss = Entry Price - (ATR × Multiplier)',
    explanation:
      'Places a hypothetical stop distance proportional to recent volatility so routine price noise is less likely to trigger an exit. Never immune to overnight gaps.',
    engine: 'Java — StopLossService (Phase 2)',
  },
  {
    id: 'position-sizing',
    category: 'Risk Management',
    name: 'Fixed-Fractional Position Sizing',
    formula: 'Risk Budget = Capital × (Risk % / 100) | Qty = floor(Risk Budget / |Entry - Stop-Loss|)',
    explanation:
      'Determines whole-share quantity so the planned loss at the stop-loss stays within a user-defined risk budget before slippage and gaps.',
    engine: 'Java — PositionSizingService (Phase 2)',
  },
  {
    id: 'risk-reward',
    category: 'Risk Management',
    name: 'Risk/Reward Ratio & Break-Even Win Rate',
    formula: 'R/R = Reward / Risk | Break-Even Win Rate % = (Risk / (Risk + Reward)) × 100',
    explanation:
      'Shows the minimum win rate required to break even before transaction costs. A higher R/R ratio alone does not guarantee profitability.',
    engine: 'Java — RiskRewardService (Phase 2)',
  },
  {
    id: 'gap-slippage',
    category: 'Execution & Costs',
    name: 'Opening Gap & Execution Slippage',
    formula: 'Gap % = ((Today Open - Prev Close) / Prev Close) × 100 | Slippage = Actual Fill - Expected Price',
    explanation:
      'Highlights why real-world fills can differ materially from planned stop-loss or entry prices during volatile sessions.',
    engine: 'Java — Risk Module (Phase 2)',
  },
];

export const GLOSSARY = {
  OHLCV: 'Open, High, Low, Close prices and Trading Volume recorded for one candle period.',
  EMA: 'Exponential Moving Average — a moving average that weights recent closing prices more heavily.',
  SMA: 'Simple Moving Average — the arithmetic mean of closing prices over the last n candles.',
  ATR: 'Average True Range — measures typical price volatility including gaps between sessions.',
  'Risk/Reward': 'The ratio of potential reward per share to planned risk per share before costs and slippage.',
  'Data Freshness': 'Explicit tag indicating whether figures are Live, Delayed, Historical, or Simulated.',
};
