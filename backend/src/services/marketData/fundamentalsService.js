const axios = require('axios');
const env = require('../../config/env');
const { marketDataCache } = require('./cacheService');
const { findInDirectory } = require('./symbolDirectory');
const { getEffectiveMarketDataConfig } = require('./runtimeConfigService');

const FUNDAMENTALS_TTL_MS = 60 * 60 * 1000; // 1 hour

function parseNumberStrict(val) {
  if (val === null || val === undefined || val === '' || val === 'None' || val === '-' || val === 'N/A') {
    return null;
  }
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function cleanString(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s === 'None' || s === '-' || s === 'N/A') return null;
  return s;
}

function metric(value, unit, reportingPeriod, source) {
  return {
    value: value === undefined ? null : value,
    available: value !== null && value !== undefined,
    unit,
    reportingPeriod: reportingPeriod || null,
    source: source || null,
  };
}

function safeGrowthPercent(current, previous) {
  if (current === null || previous === null || previous === 0) return null;
  return Number((((current - previous) / Math.abs(previous)) * 100).toFixed(2));
}

function buildAnnualHistoryFromAlphaVantage(incAnnual, balAnnual, cfAnnual, source) {
  const balByYear = new Map();
  for (const b of balAnnual) {
    if (b?.fiscalDateEnding) balByYear.set(b.fiscalDateEnding.slice(0, 4), b);
  }
  const cfByYear = new Map();
  for (const c of cfAnnual) {
    if (c?.fiscalDateEnding) cfByYear.set(c.fiscalDateEnding.slice(0, 4), c);
  }

  return incAnnual.slice(0, 6).map((inc, idx) => {
    const yearKey = inc.fiscalDateEnding ? inc.fiscalDateEnding.slice(0, 4) : null;
    const prevInc = incAnnual[idx + 1] || null;
    const bal = yearKey ? balByYear.get(yearKey) : null;
    const cf = yearKey ? cfByYear.get(yearKey) : null;

    const revenue = parseNumberStrict(inc.totalRevenue);
    const prevRevenue = parseNumberStrict(prevInc?.totalRevenue);
    const operatingIncome = parseNumberStrict(inc.operatingIncome);
    const netProfit = parseNumberStrict(inc.netIncome);
    const prevNetProfit = parseNumberStrict(prevInc?.netIncome);
    const totalAssets = parseNumberStrict(bal?.totalAssets);
    const totalDebt = parseNumberStrict(bal?.shortLongTermDebtTotal ?? bal?.totalLiabilities);
    const shareholderEquity = parseNumberStrict(bal?.totalShareholderEquity);
    const operatingCashFlow = parseNumberStrict(cf?.operatingCashflow);
    const capex = parseNumberStrict(cf?.capitalExpenditures);
    const freeCashFlow = operatingCashFlow !== null && capex !== null
      ? operatingCashFlow - Math.abs(capex)
      : null;

    return {
      fiscalPeriod: inc.fiscalDateEnding || null,
      revenue,
      revenueGrowthPercent: safeGrowthPercent(revenue, prevRevenue),
      operatingIncome,
      netProfit,
      profitGrowthPercent: safeGrowthPercent(netProfit, prevNetProfit),
      operatingMarginPercent: revenue && operatingIncome !== null ? Number(((operatingIncome / revenue) * 100).toFixed(2)) : null,
      netMarginPercent: revenue && netProfit !== null ? Number(((netProfit / revenue) * 100).toFixed(2)) : null,
      totalAssets,
      totalDebt,
      shareholderEquity,
      operatingCashFlow,
      freeCashFlow,
      source,
    };
  });
}

async function fetchAlphaVantageFundamentals(symbol, exchange, config) {
  const http = axios.create({
    baseURL: (config.marketDataBaseUrl || 'https://www.alphavantage.co').replace(/\/+$/, ''),
    timeout: config.marketDataTimeoutMs || 10000,
  });

  const providerSymbol =
    !symbol.includes('.') && (exchange === 'BSE' || exchange === 'NSE') ? `${symbol}.BSE` : symbol;

  const [ovRes, incRes, balRes, cfRes] = await Promise.allSettled([
    http.get('/query', { params: { function: 'OVERVIEW', symbol: providerSymbol, apikey: config.marketDataApiKey } }),
    http.get('/query', { params: { function: 'INCOME_STATEMENT', symbol: providerSymbol, apikey: config.marketDataApiKey } }),
    http.get('/query', { params: { function: 'BALANCE_SHEET', symbol: providerSymbol, apikey: config.marketDataApiKey } }),
    http.get('/query', { params: { function: 'CASH_FLOW', symbol: providerSymbol, apikey: config.marketDataApiKey } }),
  ]);

  const ov = ovRes.status === 'fulfilled' ? ovRes.value.data : {};
  if (ov?.Note || ov?.Information) {
    const err = new Error(ov.Note || ov.Information);
    err.statusCode = 429;
    err.errorCode = 'PROVIDER_RATE_LIMITED';
    throw err;
  }

  const inc = incRes.status === 'fulfilled' ? incRes.value.data : {};
  const bal = balRes.status === 'fulfilled' ? balRes.value.data : {};
  const cf = cfRes.status === 'fulfilled' ? cfRes.value.data : {};

  const annualReports = Array.isArray(inc.annualReports) ? inc.annualReports : [];
  const quarterlyReports = Array.isArray(inc.quarterlyReports) ? inc.quarterlyReports : [];
  const balAnnual = Array.isArray(bal.annualReports) ? bal.annualReports : [];
  const cfAnnual = Array.isArray(cf.annualReports) ? cf.annualReports : [];
  const latestBal = balAnnual[0] || null;
  const latestCf = cfAnnual[0] || null;

  const hasAnyData = Boolean(ov?.Symbol || annualReports.length || quarterlyReports.length);
  if (!hasAnyData) {
    const err = new Error(
      `No fundamental disclosures returned by Alpha Vantage for ${providerSymbol}. Some exchanges or free tiers have limited fundamental coverage.`
    );
    err.statusCode = 404;
    err.errorCode = 'FUNDAMENTALS_UNAVAILABLE';
    throw err;
  }

  const source = 'Alpha Vantage Fundamental Disclosures';
  const latestInc = annualReports[0] || null;
  const prevInc = annualReports[1] || null;
  const fiscalPeriod = latestInc?.fiscalDateEnding || ov.LatestQuarter || null;
  const currency = ov.Currency || latestInc?.reportedCurrency || (exchange === 'NSE' || exchange === 'BSE' ? 'INR' : 'USD');

  const rev = parseNumberStrict(latestInc?.totalRevenue ?? ov.RevenueTTM);
  const prevRev = parseNumberStrict(prevInc?.totalRevenue);
  const netProfit = parseNumberStrict(latestInc?.netIncome);
  const prevNetProfit = parseNumberStrict(prevInc?.netIncome);
  const opIncome = parseNumberStrict(latestInc?.operatingIncome);
  const totalDebt = parseNumberStrict(latestBal?.shortLongTermDebtTotal ?? latestBal?.totalLiabilities);
  const equity = parseNumberStrict(latestBal?.totalShareholderEquity);
  const totalAssets = parseNumberStrict(latestBal?.totalAssets);
  const currLiab = parseNumberStrict(latestBal?.totalCurrentLiabilities);

  const debtToEquity = totalDebt !== null && equity !== null && equity !== 0
    ? Number((totalDebt / equity).toFixed(2))
    : null;

  const capitalEmployed = totalAssets !== null && currLiab !== null ? totalAssets - currLiab : null;
  const roce = opIncome !== null && capitalEmployed !== null && capitalEmployed > 0
    ? Number(((opIncome / capitalEmployed) * 100).toFixed(2))
    : null;

  const roeRaw = parseNumberStrict(ov.ReturnOnEquityTTM);
  const opMarginRaw = parseNumberStrict(ov.OperatingMarginTTM);
  const netMarginRaw = parseNumberStrict(ov.ProfitMargin);
  const divYieldRaw = parseNumberStrict(ov.DividendYield);

  const opCashFlow = parseNumberStrict(latestCf?.operatingCashflow);
  const capex = parseNumberStrict(latestCf?.capitalExpenditures);
  const freeCashFlow = opCashFlow !== null && capex !== null ? opCashFlow - Math.abs(capex) : null;

  const annualFinancials = buildAnnualHistoryFromAlphaVantage(annualReports, balAnnual, cfAnnual, source);

  const quarterlyResults = quarterlyReports.slice(0, 8).map((q) => {
    const qRev = parseNumberStrict(q.totalRevenue);
    const qProfit = parseNumberStrict(q.netIncome);
    const qOp = parseNumberStrict(q.operatingIncome);
    return {
      period: q.fiscalDateEnding || null,
      revenue: qRev,
      netProfit: qProfit,
      operatingIncome: qOp,
      operatingMarginPercent: qRev && qOp !== null ? Number(((qOp / qRev) * 100).toFixed(2)) : null,
      source,
    };
  });

  return {
    symbol,
    companyName: cleanString(ov.Name),
    exchange: exchange || cleanString(ov.Exchange),
    sector: cleanString(ov.Sector),
    industry: cleanString(ov.Industry),
    currency,
    dataSource: source,
    dataFreshness: 'HISTORICAL',
    lastUpdated: fiscalPeriod || new Date().toISOString().slice(0, 10),
    companyProfile: {
      description: cleanString(ov.Description),
      country: cleanString(ov.Country),
      address: cleanString(ov.Address),
      officialSite: cleanString(ov.OfficialSite),
      cik: cleanString(ov.CIK),
      fiscalYearEnd: cleanString(ov.FiscalYearEnd),
      marketCap: parseNumberStrict(ov.MarketCapitalization),
      sharesOutstanding: parseNumberStrict(ov.SharesOutstanding),
      week52High: parseNumberStrict(ov['52WeekHigh']),
      week52Low: parseNumberStrict(ov['52WeekLow']),
      beta: parseNumberStrict(ov.Beta),
      dividendYieldPercent: divYieldRaw !== null ? Number((divYieldRaw * 100).toFixed(2)) : null,
      source,
    },
    metrics: {
      revenue: metric(rev, currency, fiscalPeriod, source),
      revenueGrowthPercent: metric(
        parseNumberStrict(ov.QuarterlyRevenueGrowthYOY) !== null
          ? Number((Number(ov.QuarterlyRevenueGrowthYOY) * 100).toFixed(2))
          : safeGrowthPercent(rev, prevRev),
        '%',
        fiscalPeriod,
        source
      ),
      netProfit: metric(netProfit, currency, fiscalPeriod, source),
      profitGrowthPercent: metric(
        parseNumberStrict(ov.QuarterlyEarningsGrowthYOY) !== null
          ? Number((Number(ov.QuarterlyEarningsGrowthYOY) * 100).toFixed(2))
          : safeGrowthPercent(netProfit, prevNetProfit),
        '%',
        fiscalPeriod,
        source
      ),
      eps: metric(parseNumberStrict(ov.EPS), currency, ov.LatestQuarter || fiscalPeriod, source),
      peRatio: metric(parseNumberStrict(ov.PERatio), 'x', ov.LatestQuarter || fiscalPeriod, source),
      pbRatio: metric(parseNumberStrict(ov.PriceToBookRatio), 'x', ov.LatestQuarter || fiscalPeriod, source),
      roePercent: metric(roeRaw !== null ? Number((roeRaw * 100).toFixed(2)) : null, '%', ov.LatestQuarter || fiscalPeriod, source),
      rocePercent: metric(roce, '%', fiscalPeriod, source),
      debtToEquity: metric(debtToEquity, 'x', latestBal?.fiscalDateEnding || fiscalPeriod, source),
      operatingMarginPercent: metric(opMarginRaw !== null ? Number((opMarginRaw * 100).toFixed(2)) : null, '%', ov.LatestQuarter || fiscalPeriod, source),
      netProfitMarginPercent: metric(netMarginRaw !== null ? Number((netMarginRaw * 100).toFixed(2)) : null, '%', ov.LatestQuarter || fiscalPeriod, source),
      operatingCashFlow: metric(opCashFlow, currency, latestCf?.fiscalDateEnding || fiscalPeriod, source),
      freeCashFlow: metric(freeCashFlow, currency, latestCf?.fiscalDateEnding || fiscalPeriod, source),
    },
    annualFinancials,
    quarterlyResults,
    disclaimer:
      'Company profiles, multi-year financial statements, and ratios come strictly from authorised provider disclosures. Unavailable fields remain null (displayed as "—") and are never invented.',
  };
}

async function fetchTwelveDataFundamentals(symbol, exchange, config) {
  const http = axios.create({
    baseURL: (config.marketDataBaseUrl || 'https://api.twelvedata.com').replace(/\/+$/, ''),
    timeout: config.marketDataTimeoutMs || 10000,
  });

  const baseParams = { symbol, apikey: config.marketDataApiKey, ...(exchange ? { exchange } : {}) };
  const [profileRes, statsRes, incAnnualRes, incQtrRes, balRes, cfRes] = await Promise.allSettled([
    http.get('/profile', { params: baseParams }),
    http.get('/statistics', { params: baseParams }),
    http.get('/income_statement', { params: { ...baseParams, period: 'annual' } }),
    http.get('/income_statement', { params: { ...baseParams, period: 'quarterly' } }),
    http.get('/balance_sheet', { params: { ...baseParams, period: 'annual' } }),
    http.get('/cash_flow', { params: { ...baseParams, period: 'annual' } }),
  ]);

  const profileData = profileRes.status === 'fulfilled' && profileRes.value.data?.status !== 'error'
    ? profileRes.value.data
    : null;
  const statsData = statsRes.status === 'fulfilled' ? statsRes.value.data : null;

  if (statsData?.status === 'error' && !profileData) {
    const err = new Error(
      statsData.message || 'Twelve Data fundamentals endpoint requires an eligible data plan.'
    );
    err.statusCode = statsData.code === 429 ? 429 : 502;
    err.errorCode = statsData.code === 429 ? 'PROVIDER_RATE_LIMITED' : 'FUNDAMENTALS_PLAN_RESTRICTED';
    throw err;
  }

  const s = statsData?.statistics || {};
  const val = s.valuations_metrics || {};
  const fin = s.financials || {};
  const incStmt = fin.income_statement || {};
  const balSheet = fin.balance_sheet || {};
  const cashFlow = fin.cash_flow || {};
  const stockStats = s.stock_statistics || {};
  const divSplits = s.dividends_and_splits || {};
  const priceSummary = s.stock_price_summary || {};

  const source = 'Twelve Data Financial Disclosures';
  const period = fin.fiscal_year_ends || 'Latest Disclosed Period';
  const currency = statsData?.meta?.currency || profileData?.currency || (exchange === 'NSE' || exchange === 'BSE' ? 'INR' : 'USD');

  const rawAnnualInc = incAnnualRes.status === 'fulfilled' && Array.isArray(incAnnualRes.value.data?.income_statement)
    ? incAnnualRes.value.data.income_statement
    : [];
  const rawBal = balRes.status === 'fulfilled' && Array.isArray(balRes.value.data?.balance_sheet)
    ? balRes.value.data.balance_sheet
    : [];
  const rawCf = cfRes.status === 'fulfilled' && Array.isArray(cfRes.value.data?.cash_flow)
    ? cfRes.value.data.cash_flow
    : [];
  const rawQuarters = incQtrRes.status === 'fulfilled' && Array.isArray(incQtrRes.value.data?.income_statement)
    ? incQtrRes.value.data.income_statement
    : [];

  const balByDate = new Map(rawBal.map((b) => [b.fiscal_date, b]));
  const cfByDate = new Map(rawCf.map((c) => [c.fiscal_date, c]));

  const annualFinancials = rawAnnualInc.slice(0, 6).map((row, idx) => {
    const prev = rawAnnualInc[idx + 1] || null;
    const b = balByDate.get(row.fiscal_date) || null;
    const c = cfByDate.get(row.fiscal_date) || null;
    const revenue = parseNumberStrict(row.sales);
    const prevRev = parseNumberStrict(prev?.sales);
    const opInc = parseNumberStrict(row.operating_income);
    const netProfit = parseNumberStrict(row.net_income);
    const prevNet = parseNumberStrict(prev?.net_income);
    return {
      fiscalPeriod: row.fiscal_date || null,
      revenue,
      revenueGrowthPercent: safeGrowthPercent(revenue, prevRev),
      operatingIncome: opInc,
      netProfit,
      profitGrowthPercent: safeGrowthPercent(netProfit, prevNet),
      operatingMarginPercent: revenue && opInc !== null ? Number(((opInc / revenue) * 100).toFixed(2)) : null,
      netMarginPercent: revenue && netProfit !== null ? Number(((netProfit / revenue) * 100).toFixed(2)) : null,
      totalAssets: parseNumberStrict(b?.assets?.total_assets),
      totalDebt: parseNumberStrict(b?.liabilities?.total_liabilities),
      shareholderEquity: parseNumberStrict(b?.shareholders_equity?.total_shareholders_equity),
      operatingCashFlow: parseNumberStrict(c?.operating_activities?.operating_cash_flow),
      freeCashFlow: parseNumberStrict(c?.free_cash_flow),
      source,
    };
  });

  const quarterlyResults = rawQuarters.slice(0, 8).map((q) => {
    const qRev = parseNumberStrict(q.sales);
    const qProfit = parseNumberStrict(q.net_income);
    const qOp = parseNumberStrict(q.operating_income);
    return {
      period: q.fiscal_date || null,
      revenue: qRev,
      netProfit: qProfit,
      operatingIncome: qOp,
      operatingMarginPercent: qRev && qOp !== null ? Number(((qOp / qRev) * 100).toFixed(2)) : null,
      source,
    };
  });

  const pct = (v) => {
    const n = parseNumberStrict(v);
    return n === null ? null : Number((n * 100).toFixed(2));
  };

  return {
    symbol,
    companyName: cleanString(profileData?.name || statsData?.meta?.name),
    exchange: cleanString(profileData?.exchange || statsData?.meta?.exchange || exchange),
    sector: cleanString(profileData?.sector),
    industry: cleanString(profileData?.industry),
    currency,
    dataSource: source,
    dataFreshness: 'HISTORICAL',
    lastUpdated: fin.most_recent_quarter || new Date().toISOString().slice(0, 10),
    companyProfile: {
      description: cleanString(profileData?.description),
      country: cleanString(profileData?.country),
      address: cleanString(profileData?.address),
      officialSite: cleanString(profileData?.website),
      ceo: cleanString(profileData?.CEO),
      employees: parseNumberStrict(profileData?.employees),
      fiscalYearEnd: cleanString(fin.fiscal_year_ends),
      marketCap: parseNumberStrict(val.market_capitalization),
      sharesOutstanding: parseNumberStrict(stockStats.shares_outstanding),
      week52High: parseNumberStrict(priceSummary.fifty_two_week_high),
      week52Low: parseNumberStrict(priceSummary.fifty_two_week_low),
      beta: parseNumberStrict(priceSummary.beta),
      dividendYieldPercent: pct(divSplits.forward_annual_dividend_yield),
      source,
    },
    metrics: {
      revenue: metric(parseNumberStrict(incStmt.revenue_ttm), currency, period, source),
      revenueGrowthPercent: metric(pct(incStmt.quarterly_revenue_growth), '%', fin.most_recent_quarter || period, source),
      netProfit: metric(parseNumberStrict(incStmt.net_income_to_common_ttm), currency, period, source),
      profitGrowthPercent: metric(pct(incStmt.quarterly_earnings_growth_yoy), '%', fin.most_recent_quarter || period, source),
      eps: metric(parseNumberStrict(incStmt.diluted_eps_ttm), currency, period, source),
      peRatio: metric(parseNumberStrict(val.trailing_pe), 'x', period, source),
      pbRatio: metric(parseNumberStrict(val.price_to_book_mrq), 'x', fin.most_recent_quarter || period, source),
      roePercent: metric(pct(fin.return_on_equity_ttm), '%', period, source),
      rocePercent: metric(null, '%', period, source),
      debtToEquity: metric(parseNumberStrict(balSheet.total_debt_to_equity_mrq), 'x', fin.most_recent_quarter || period, source),
      operatingMarginPercent: metric(pct(fin.operating_margin), '%', period, source),
      netProfitMarginPercent: metric(pct(fin.profit_margin), '%', period, source),
      operatingCashFlow: metric(parseNumberStrict(cashFlow.operating_cash_flow_ttm), currency, period, source),
      freeCashFlow: metric(parseNumberStrict(cashFlow.levered_free_cash_flow_ttm), currency, period, source),
    },
    annualFinancials,
    quarterlyResults,
    disclaimer:
      'Company profiles, multi-year financial statements, and ratios come strictly from authorised provider disclosures. Unavailable fields remain null (displayed as "—") and are never invented.',
  };
}

async function getCompanyFundamentals(symbol, exchange = '', config = env) {
  const cleanSymbol = String(symbol || '').trim().toUpperCase();
  if (!cleanSymbol || !/^[A-Z0-9._-]{1,20}$/.test(cleanSymbol)) {
    const err = new Error('Invalid stock symbol format.');
    err.statusCode = 400;
    err.errorCode = 'INVALID_SYMBOL';
    throw err;
  }

  const dirMeta = findInDirectory(cleanSymbol, exchange);
  const resolvedExchange = String(exchange || dirMeta?.exchange || '').trim().toUpperCase();
  const cacheKey = `fundamentals:${cleanSymbol}:${resolvedExchange}`;
  const cached = marketDataCache.get(cacheKey);
  if (cached) return { ...cached, fromCache: true };

  const effective = getEffectiveMarketDataConfig(config);
  const providerId = (effective.marketDataProvider || 'unconfigured').toLowerCase();
  if (!effective.marketDataApiKey || providerId === 'unconfigured') {
    const err = new Error(
      'Authorised financial-data provider is not configured. Open Settings → Market Data Provider to add your key (or configure .env). Financial figures are never invented.'
    );
    err.statusCode = 503;
    err.errorCode = 'MARKET_DATA_PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  let data;
  if (providerId === 'alphavantage') {
    data = await fetchAlphaVantageFundamentals(cleanSymbol, resolvedExchange, effective);
  } else if (providerId === 'twelvedata') {
    data = await fetchTwelveDataFundamentals(cleanSymbol, resolvedExchange, effective);
  } else {
    const err = new Error(`Unsupported provider '${providerId}' for fundamentals.`);
    err.statusCode = 503;
    err.errorCode = 'MARKET_DATA_PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  const enriched = {
    ...data,
    companyName: data.companyName || dirMeta?.companyName || cleanSymbol,
    sector: data.sector || dirMeta?.sector || null,
    fromCache: false,
  };

  marketDataCache.set(cacheKey, enriched, FUNDAMENTALS_TTL_MS);
  return enriched;
}

module.exports = {
  getCompanyFundamentals,
};
