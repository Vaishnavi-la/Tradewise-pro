const { getCompanyFundamentals } = require('../services/marketData/fundamentalsService');
const { generateCompleteAnalysisReport } = require('../services/analysisReportService');
const { sendSuccess } = require('../utils/apiResponse');

async function fundamentals(req, res, next) {
  try {
    const { symbol } = req.params;
    const exchange = req.query.exchange || '';
    const data = await getCompanyFundamentals(symbol, exchange);
    return sendSuccess(res, data);
  } catch (error) {
    return next(error);
  }
}

async function report(req, res, next) {
  try {
    const { symbol } = req.params;
    const data = await generateCompleteAnalysisReport({
      symbol,
      exchange: req.query.exchange || '',
      timeframe: req.query.timeframe || '1d',
      capital: req.query.capital ? Number(req.query.capital) : 100000,
      riskPercent: req.query.riskPercent ? Number(req.query.riskPercent) : 1,
      atrMultiplier: req.query.atrMultiplier ? Number(req.query.atrMultiplier) : 1.5,
      rewardMultiple: req.query.rewardMultiple ? Number(req.query.rewardMultiple) : 2,
    });
    return sendSuccess(res, data);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  fundamentals,
  report,
};
