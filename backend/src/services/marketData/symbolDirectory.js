/**
 * Built-in verified quick-start directory covering major National (NSE/BSE India)
 * and International (US, UK, Europe, Japan, Hong Kong, Canada, Australia) equities.
 * Full exchange registries (all listed companies) also resolve live via authorised
 * provider search and MongoDB CompanyDirectory sync.
 * Contains ZERO invented prices or financial figures.
 */
const EQUITY_DIRECTORY = [
  // --- National: India (NSE / BSE) ---
  { symbol: 'INFY', bseCode: '500209', companyName: 'Infosys Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Information Technology', aliases: ['infosys', 'infy'] },
  { symbol: 'TCS', bseCode: '532540', companyName: 'Tata Consultancy Services Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Information Technology', aliases: ['tcs', 'tata consultancy'] },
  { symbol: 'RELIANCE', bseCode: '500325', companyName: 'Reliance Industries Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Energy & Conglomerate', aliases: ['reliance', 'ril', 'reliance industries'] },
  { symbol: 'HDFCBANK', bseCode: '500180', companyName: 'HDFC Bank Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Banking & Finance', aliases: ['hdfc', 'hdfc bank', 'hdfcbank'] },
  { symbol: 'ICICIBANK', bseCode: '532174', companyName: 'ICICI Bank Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Banking & Finance', aliases: ['icici', 'icici bank', 'icicibank'] },
  { symbol: 'SBIN', bseCode: '500112', companyName: 'State Bank of India', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Banking & Finance', aliases: ['sbi', 'state bank', 'sbin'] },
  { symbol: 'BHARTIARTL', bseCode: '532454', companyName: 'Bharti Airtel Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Telecommunications', aliases: ['airtel', 'bharti airtel', 'bhartiartl'] },
  { symbol: 'ITC', bseCode: '500875', companyName: 'ITC Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Consumer Goods', aliases: ['itc'] },
  { symbol: 'LT', bseCode: '500510', companyName: 'Larsen & Toubro Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Engineering & Infrastructure', aliases: ['l&t', 'larsen', 'larsen and toubro', 'lt'] },
  { symbol: 'KOTAKBANK', bseCode: '500247', companyName: 'Kotak Mahindra Bank Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Banking & Finance', aliases: ['kotak', 'kotak bank', 'kotakbank'] },
  { symbol: 'HINDUNILVR', bseCode: '500696', companyName: 'Hindustan Unilever Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Consumer Goods', aliases: ['hul', 'hindustan unilever', 'hindunilvr'] },
  { symbol: 'AXISBANK', bseCode: '532215', companyName: 'Axis Bank Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Banking & Finance', aliases: ['axis', 'axis bank', 'axisbank'] },
  { symbol: 'BAJFINANCE', bseCode: '500034', companyName: 'Bajaj Finance Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Financial Services', aliases: ['bajaj finance', 'bajfinance'] },
  { symbol: 'HCLTECH', bseCode: '532281', companyName: 'HCL Technologies Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Information Technology', aliases: ['hcl', 'hcl tech', 'hcltech'] },
  { symbol: 'WIPRO', bseCode: '507685', companyName: 'Wipro Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Information Technology', aliases: ['wipro'] },
  { symbol: 'MARUTI', bseCode: '532500', companyName: 'Maruti Suzuki India Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Automobiles', aliases: ['maruti', 'maruti suzuki'] },
  { symbol: 'SUNPHARMA', bseCode: '524715', companyName: 'Sun Pharmaceutical Industries Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Pharmaceuticals', aliases: ['sun pharma', 'sunpharma'] },
  { symbol: 'TATAMOTORS', bseCode: '500570', companyName: 'Tata Motors Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Automobiles', aliases: ['tata motors', 'tatamotors'] },
  { symbol: 'TATASTEEL', bseCode: '500470', companyName: 'Tata Steel Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Metals & Mining', aliases: ['tata steel', 'tatasteel'] },
  { symbol: 'ASIANPAINT', bseCode: '500820', companyName: 'Asian Paints Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Consumer Goods', aliases: ['asian paints', 'asianpaint'] },
  { symbol: 'TITAN', bseCode: '500114', companyName: 'Titan Company Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Consumer Discretionary', aliases: ['titan'] },
  { symbol: 'M&M', bseCode: '500520', companyName: 'Mahindra & Mahindra Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Automobiles', aliases: ['mahindra', 'm&m'] },
  { symbol: 'NTPC', bseCode: '532555', companyName: 'NTPC Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Power & Utilities', aliases: ['ntpc'] },
  { symbol: 'POWERGRID', bseCode: '532898', companyName: 'Power Grid Corporation of India Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Power & Utilities', aliases: ['powergrid', 'power grid'] },
  { symbol: 'ADANIENT', bseCode: '512599', companyName: 'Adani Enterprises Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Diversified Conglomerate', aliases: ['adani', 'adani enterprises'] },
  { symbol: 'ADANIPORTS', bseCode: '532921', companyName: 'Adani Ports and Special Economic Zone Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Logistics & Ports', aliases: ['adani ports', 'adaniports'] },
  { symbol: 'ULTRACEMCO', bseCode: '532538', companyName: 'UltraTech Cement Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Construction Materials', aliases: ['ultratech', 'cement'] },
  { symbol: 'NESTLEIND', bseCode: '500790', companyName: 'Nestle India Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Consumer Staples', aliases: ['nestle', 'nestle india'] },
  { symbol: 'DRREDDY', bseCode: '500124', companyName: 'Dr. Reddy\'s Laboratories Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Pharmaceuticals', aliases: ['dr reddy', 'drreddy'] },
  { symbol: 'CIPLA', bseCode: '500087', companyName: 'Cipla Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Pharmaceuticals', aliases: ['cipla'] },
  { symbol: 'ONGC', bseCode: '500312', companyName: 'Oil and Natural Gas Corporation Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Energy', aliases: ['ongc'] },
  { symbol: 'COALINDIA', bseCode: '533278', companyName: 'Coal India Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Metals & Mining', aliases: ['coal india', 'coalindia'] },
  { symbol: 'JSWSTEEL', bseCode: '500228', companyName: 'JSW Steel Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Metals & Mining', aliases: ['jsw', 'jsw steel'] },
  { symbol: 'TECHM', bseCode: '532755', companyName: 'Tech Mahindra Limited', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Information Technology', aliases: ['tech mahindra', 'techm'] },
  { symbol: 'ZOMATO', bseCode: '543320', companyName: 'Eternal Limited (Zomato)', exchange: 'NSE', country: 'India', currency: 'INR', sector: 'Consumer Internet', aliases: ['zomato', 'eternal'] },

  // --- International: United States (NASDAQ / NYSE) ---
  { symbol: 'AAPL', bseCode: null, companyName: 'Apple Inc.', exchange: 'NASDAQ', country: 'United States', currency: 'USD', sector: 'Technology', aliases: ['apple', 'aapl'] },
  { symbol: 'MSFT', bseCode: null, companyName: 'Microsoft Corporation', exchange: 'NASDAQ', country: 'United States', currency: 'USD', sector: 'Technology', aliases: ['microsoft', 'msft'] },
  { symbol: 'GOOGL', bseCode: null, companyName: 'Alphabet Inc.', exchange: 'NASDAQ', country: 'United States', currency: 'USD', sector: 'Communication Services', aliases: ['google', 'alphabet', 'googl'] },
  { symbol: 'AMZN', bseCode: null, companyName: 'Amazon.com, Inc.', exchange: 'NASDAQ', country: 'United States', currency: 'USD', sector: 'Consumer Discretionary', aliases: ['amazon', 'amzn'] },
  { symbol: 'NVDA', bseCode: null, companyName: 'NVIDIA Corporation', exchange: 'NASDAQ', country: 'United States', currency: 'USD', sector: 'Semiconductors', aliases: ['nvidia', 'nvda'] },
  { symbol: 'META', bseCode: null, companyName: 'Meta Platforms, Inc.', exchange: 'NASDAQ', country: 'United States', currency: 'USD', sector: 'Communication Services', aliases: ['meta', 'facebook'] },
  { symbol: 'TSLA', bseCode: null, companyName: 'Tesla, Inc.', exchange: 'NASDAQ', country: 'United States', currency: 'USD', sector: 'Automobiles', aliases: ['tesla', 'tsla'] },
  { symbol: 'JPM', bseCode: null, companyName: 'JPMorgan Chase & Co.', exchange: 'NYSE', country: 'United States', currency: 'USD', sector: 'Banking & Finance', aliases: ['jpmorgan', 'jp morgan', 'jpm'] },
  { symbol: 'V', bseCode: null, companyName: 'Visa Inc.', exchange: 'NYSE', country: 'United States', currency: 'USD', sector: 'Financial Services', aliases: ['visa'] },
  { symbol: 'JNJ', bseCode: null, companyName: 'Johnson & Johnson', exchange: 'NYSE', country: 'United States', currency: 'USD', sector: 'Healthcare', aliases: ['johnson', 'jnj'] },
  { symbol: 'WMT', bseCode: null, companyName: 'Walmart Inc.', exchange: 'NYSE', country: 'United States', currency: 'USD', sector: 'Consumer Staples', aliases: ['walmart', 'wmt'] },
  { symbol: 'BRK.B', bseCode: null, companyName: 'Berkshire Hathaway Inc.', exchange: 'NYSE', country: 'United States', currency: 'USD', sector: 'Diversified Financials', aliases: ['berkshire', 'buffett'] },

  // --- International: UK (LSE), Europe (XETRA), Japan (TSE), Hong Kong (HKEX), Canada (TSX), Australia (ASX) ---
  { symbol: 'SHEL', bseCode: null, companyName: 'Shell plc', exchange: 'LSE', country: 'United Kingdom', currency: 'GBP', sector: 'Energy', aliases: ['shell'] },
  { symbol: 'AZN', bseCode: null, companyName: 'AstraZeneca PLC', exchange: 'LSE', country: 'United Kingdom', currency: 'GBP', sector: 'Pharmaceuticals', aliases: ['astrazeneca'] },
  { symbol: 'HSBA', bseCode: null, companyName: 'HSBC Holdings plc', exchange: 'LSE', country: 'United Kingdom', currency: 'GBP', sector: 'Banking & Finance', aliases: ['hsbc'] },
  { symbol: 'SAP', bseCode: null, companyName: 'SAP SE', exchange: 'XETRA', country: 'Germany', currency: 'EUR', sector: 'Enterprise Software', aliases: ['sap'] },
  { symbol: 'SIE', bseCode: null, companyName: 'Siemens AG', exchange: 'XETRA', country: 'Germany', currency: 'EUR', sector: 'Industrials', aliases: ['siemens'] },
  { symbol: '7203', bseCode: null, companyName: 'Toyota Motor Corporation', exchange: 'TSE', country: 'Japan', currency: 'JPY', sector: 'Automobiles', aliases: ['toyota'] },
  { symbol: '6758', bseCode: null, companyName: 'Sony Group Corporation', exchange: 'TSE', country: 'Japan', currency: 'JPY', sector: 'Technology & Entertainment', aliases: ['sony'] },
  { symbol: '0700', bseCode: null, companyName: 'Tencent Holdings Limited', exchange: 'HKEX', country: 'Hong Kong', currency: 'HKD', sector: 'Technology', aliases: ['tencent'] },
  { symbol: '9988', bseCode: null, companyName: 'Alibaba Group Holding Limited', exchange: 'HKEX', country: 'Hong Kong', currency: 'HKD', sector: 'Consumer Internet', aliases: ['alibaba'] },
  { symbol: 'SHOP', bseCode: null, companyName: 'Shopify Inc.', exchange: 'TSX', country: 'Canada', currency: 'CAD', sector: 'Technology', aliases: ['shopify'] },
  { symbol: 'RY', bseCode: null, companyName: 'Royal Bank of Canada', exchange: 'TSX', country: 'Canada', currency: 'CAD', sector: 'Banking & Finance', aliases: ['rbc', 'royal bank of canada'] },
  { symbol: 'BHP', bseCode: null, companyName: 'BHP Group Limited', exchange: 'ASX', country: 'Australia', currency: 'AUD', sector: 'Metals & Mining', aliases: ['bhp'] },
];

function searchLocalDirectory(query, exchangeFilter = '') {
  const q = String(query || '').trim().toLowerCase();
  const exch = String(exchangeFilter || '').trim().toUpperCase();

  if (!q) {
    return EQUITY_DIRECTORY
      .filter((item) => !exch || exch === 'ALL' || item.exchange === exch || (exch === 'BSE' && item.bseCode))
      .slice(0, 24)
      .map((item) => formatEntry(item, exch === 'BSE' && item.bseCode ? 'BSE' : item.exchange));
  }

  const matches = [];
  for (const item of EQUITY_DIRECTORY) {
    const matchesText =
      item.symbol.toLowerCase().includes(q) ||
      item.companyName.toLowerCase().includes(q) ||
      item.country.toLowerCase().includes(q) ||
      item.sector.toLowerCase().includes(q) ||
      (item.bseCode && item.bseCode.includes(q)) ||
      item.aliases.some((alias) => alias.includes(q));

    if (!matchesText) continue;

    if (!exch || exch === 'ALL') {
      matches.push(formatEntry(item, item.exchange));
      if (item.bseCode) {
        matches.push(formatEntry(item, 'BSE'));
      }
    } else if (exch === 'BSE' && item.bseCode) {
      matches.push(formatEntry(item, 'BSE'));
    } else if (item.exchange === exch) {
      matches.push(formatEntry(item, item.exchange));
    }
  }
  return matches;
}

function findInDirectory(symbol, exchange = '') {
  const sym = String(symbol || '').trim().toUpperCase();
  const exch = String(exchange || '').trim().toUpperCase();
  const found = EQUITY_DIRECTORY.find(
    (item) => item.symbol === sym || item.bseCode === sym
  );
  if (!found) return null;
  const resolvedExchange = exch || found.exchange;
  return formatEntry(found, resolvedExchange);
}

function formatEntry(item, exchange) {
  return {
    symbol: item.symbol,
    bseCode: item.bseCode,
    companyName: item.companyName,
    exchange,
    country: item.country,
    currency: item.currency,
    sector: item.sector,
    source: 'VERIFIED_GLOBAL_DIRECTORY',
  };
}

module.exports = {
  EQUITY_DIRECTORY,
  searchLocalDirectory,
  findInDirectory,
};
