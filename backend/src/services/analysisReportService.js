const { getStockQuote, getStockHistory } = require('./marketData/marketDataService');
const { getCompanyFundamentals } = require('./marketData/fundamentalsService');
const { postCalculation } = require('./javaEngineClient');

/**
 * Assembles the complete 18-section (A–R) Structured Trade Analysis Report (Section 16).
 * Delegates 100% of indicator, S/R, and risk calculations to the Java Spring Boot microservice.
 */
async function generateCompleteAnalysisReport({
  symbol,
  exchange = '',
  timeframe = '1d',
  capital = 100000,
  riskPercent = 1,
  atrMultiplier = 1.5,
  rewardMultiple = 2,
}) {
  const [quote, history] = await Promise.all([
    getStockQuote(symbol, exchange),
    getStockHistory(symbol, timeframe, exchange, 250),
  ]);

  const candles = history.candles || [];
  const latestPrice = quote.lastPrice ?? (candles.length ? candles[candles.length - 1].close : null);

  // Gracefully attempt fundamentals without failing the technical report if fundamental plan is unavailable
  let fundamentals = null;
  let fundamentalsNote = null;
  try {
    fundamentals = await getCompanyFundamentals(symbol, quote.exchange || exchange);
  } catch (err) {
    fundamentalsNote = err.message || 'Fundamental disclosures unavailable from current data provider.';
  }

  // Run Java technical analysis engines in parallel
  const [emaRes, sma20Res, sma50Res, sma200Res, srRes, volRes, rsiRes, macdRes, atrRes, adxRes] =
    await Promise.allSettled([
      postCalculation('/api/internal/analysis/ema', { candles, periods: [9, 20, 50, 100, 200] }),
      postCalculation('/api/internal/analysis/sma', { candles, period: 20 }),
      postCalculation('/api/internal/analysis/sma', { candles, period: 50 }),
      postCalculation('/api/internal/analysis/sma', { candles, period: 200 }),
      postCalculation('/api/internal/analysis/support-resistance', { candles, swingLookback: 3 }),
      postCalculation('/api/internal/analysis/volume', { candles, lookbackPeriod: 20, includeVolumeProfile: false }),
      postCalculation('/api/internal/analysis/rsi', { candles, period: 14 }),
      postCalculation('/api/internal/analysis/macd', { candles, fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 }),
      postCalculation('/api/internal/analysis/atr', { candles, period: 14 }),
      postCalculation('/api/internal/analysis/adx', { candles, period: 14 }),
    ]);

  const ema = emaRes.status === 'fulfilled' ? emaRes.value.data : null;
  const sma20 = sma20Res.status === 'fulfilled' ? sma20Res.value.data : null;
  const sma50 = sma50Res.status === 'fulfilled' ? sma50Res.value.data : null;
  const sma200 = sma200Res.status === 'fulfilled' ? sma200Res.value.data : null;
  const sr = srRes.status === 'fulfilled' ? srRes.value.data : null;
  const volume = volRes.status === 'fulfilled' ? volRes.value.data : null;
  const rsi = rsiRes.status === 'fulfilled' ? rsiRes.value.data : null;
  const macd = macdRes.status === 'fulfilled' ? macdRes.value.data : null;
  const atr = atrRes.status === 'fulfilled' ? atrRes.value.data : null;
  const adx = adxRes.status === 'fulfilled' ? adxRes.value.data : null;

  // Hypothetical planning calculations (K–O) delegated exclusively to Java calculators
  const nearestSupport = sr?.potentialSupportZones?.[0]?.midpoint ?? null;
  const nearestResistance = sr?.potentialResistanceZones?.[0]?.midpoint ?? null;
  const ema20Val = ema?.periods?.[20]?.latestValue ?? null;
  const ema50Val = ema?.periods?.[50]?.latestValue ?? null;

  let entryPlan = null;
  let stopPlan = null;
  let targetPlan = null;
  let riskRewardPlan = null;
  let positionSizePlan = null;

  if (latestPrice && latestPrice > 0) {
    try {
      const setupType = ema20Val ? 'PULLBACK' : nearestSupport ? 'SUPPORT_BASED' : 'BREAKOUT';
      if (setupType !== 'BREAKOUT' || nearestResistance) {
        const entryResp = await postCalculation('/api/internal/calculator/entry', {
          setupType,
          currentPrice: latestPrice,
          supportLevel: nearestSupport,
          resistanceLevel: nearestResistance,
          ema20: ema20Val,
          ema50: ema50Val,
          bufferPercent: 0.5,
          volumeObservation: volume?.priceVolumeObservation || 'Not available',
        });
        entryPlan = entryResp.data;
      }
    } catch {
      entryPlan = null;
    }

    const refEntry = entryPlan?.referenceEntryPrice || latestPrice;

    try {
      const stopResp = await postCalculation('/api/internal/calculator/stop-loss', {
        direction: 'LONG',
        method: atr?.latestAtr ? 'ATR_BASED' : 'FIXED_PERCENT',
        entryPrice: refEntry,
        fixedPercent: 5,
        atr: atr?.latestAtr || null,
        atrMultiplier: Number(atrMultiplier) || 1.5,
      });
      stopPlan = stopResp.data;
    } catch {
      stopPlan = null;
    }

    if (stopPlan?.stopLossPrice) {
      try {
        const targetResp = await postCalculation('/api/internal/calculator/target', {
          direction: 'LONG',
          method: 'RISK_REWARD',
          entryPrice: refEntry,
          stopLossPrice: stopPlan.stopLossPrice,
          rewardMultiple: Number(rewardMultiple) || 2,
          resistanceOrSupportLevel: nearestResistance,
        });
        targetPlan = targetResp.data;
      } catch {
        targetPlan = null;
      }

      try {
        const posResp = await postCalculation('/api/internal/calculator/position-size', {
          accountCapital: Number(capital) || 100000,
          riskPercent: Number(riskPercent) || 1,
          entryPrice: refEntry,
          stopLossPrice: stopPlan.stopLossPrice,
          estimatedTransactionCosts: 0,
        });
        positionSizePlan = posResp.data;
      } catch {
        positionSizePlan = null;
      }

      if (targetPlan?.targetPrice) {
        try {
          const rrResp = await postCalculation('/api/internal/calculator/risk-reward', {
            direction: 'LONG',
            entryPrice: refEntry,
            stopLossPrice: stopPlan.stopLossPrice,
            targetPrice: targetPlan.targetPrice,
            quantity: Math.max(1, positionSizePlan?.adjustedQuantity || 1),
            estimatedCosts: 0,
          });
          riskRewardPlan = rrResp.data;
        } catch {
          riskRewardPlan = null;
        }
      }
    }
  }

  // Synthesize strictly neutral educational summary (Section R)
  const summary = buildNeutralEducationalSummary({ ema, rsi, macd, volume, adx, candleCount: candles.length });

  return {
    generatedAt: new Date().toISOString(),
    timeframe,
    sections: {
      A_companyInformation: {
        symbol: quote.symbol,
        companyName: quote.companyName,
        exchange: quote.exchange,
        sector: quote.sector || fundamentals?.sector || null,
        currency: quote.currency,
      },
      B_marketDataStatus: {
        lastPrice: quote.lastPrice,
        previousClose: quote.previousClose,
        open: quote.open,
        dayHigh: quote.dayHigh,
        dayLow: quote.dayLow,
        volume: quote.volume,
        change: quote.change,
        percentChange: quote.percentChange,
        dataSource: quote.dataSource,
        lastUpdated: quote.lastUpdated,
        dataFreshness: quote.dataFreshness,
        freshnessNote: quote.freshnessNote,
        candleCount: candles.length,
      },
      C_overallPriceTrend: {
        emaAlignment: ema?.alignment?.status || 'INSUFFICIENT_DATA',
        adxStrength: adx?.trendStrengthObservation || 'Insufficient candles for ADX',
        explanation:
          ema?.alignment?.explanation ||
          'Additional historical candles are needed to classify multi-moving-average trend alignment.',
      },
      D_emaAnalysis: ema,
      E_smaAnalysis: {
        sma20: sma20 ? { latestValue: sma20.latestValue, formula: sma20.formula } : null,
        sma50: sma50 ? { latestValue: sma50.latestValue, formula: sma50.formula } : null,
        sma200: sma200 ? { latestValue: sma200.latestValue, formula: sma200.formula } : null,
      },
      F_supportAndResistance: sr,
      G_volumeAnalysis: volume,
      H_rsiAnalysis: rsi,
      I_macdAnalysis: macd,
      J_atrAndVolatility: atr,
      K_possibleEntryZones: entryPlan,
      L_possibleStopLoss: stopPlan,
      M_possibleTarget: targetPlan,
      N_riskReward: riskRewardPlan,
      O_positionSizing: positionSizePlan,
      P_fundamentals: fundamentals || { available: false, note: fundamentalsNote },
      Q_risksAndLimitations: [
        'Technical indicators are derived solely from past price and volume and never guarantee future price direction.',
        'Market data may be delayed or historical depending on exchange licensing and provider subscription tier.',
        'Stop-loss levels can experience overnight gaps or adverse slippage during rapid market volatility.',
        'Position sizing uses user-configured educational assumptions (capital & risk %) and is not personalized financial advice.',
        'Automatic support and resistance detections represent potential historical reaction zones subject to pivot confirmation delay.',
      ],
      R_educationalSummary: summary,
    },
  };
}

function buildNeutralEducationalSummary({ ema, rsi, macd, volume, adx, candleCount }) {
  const reasons = [];
  let positiveCount = 0;
  let negativeCount = 0;

  if (candleCount < 20) {
    return {
      label: 'Insufficient data',
      reasoning: [
        `Only ${candleCount} historical candles were available; at least 20–50 candles are recommended for reliable indicator calculations.`,
      ],
      disclaimer:
        'Educational research summary only. TradeWise Pro never generates guaranteed BUY or SELL recommendations.',
    };
  }

  if (ema?.alignment?.status === 'BULLISH_ALIGNMENT') {
    positiveCount++;
    reasons.push('Price sits above EMA 20 and EMA 50 with EMA 20 above EMA 50 (positive trend-structure observation).');
  } else if (ema?.alignment?.status === 'BEARISH_ALIGNMENT') {
    negativeCount++;
    reasons.push('Price sits below EMA 20 and EMA 50 with EMA 20 below EMA 50 (negative trend-structure observation).');
  } else if (ema?.alignment) {
    reasons.push('EMA 20 and EMA 50 alignment is mixed relative to current price.');
  }

  if (macd?.latestHistogram !== null && macd?.latestHistogram !== undefined) {
    if (macd.latestHistogram > 0) {
      positiveCount++;
      reasons.push(`MACD histogram is positive (${macd.crossoverObservation}).`);
    } else if (macd.latestHistogram < 0) {
      negativeCount++;
      reasons.push(`MACD histogram is negative (${macd.crossoverObservation}).`);
    }
  }

  if (rsi?.latestValue !== null && rsi?.latestValue !== undefined) {
    reasons.push(`RSI(${rsi.period}) is ${rsi.latestValue} (${rsi.referenceZone}; ${rsi.divergenceObservation}).`);
  }

  if (volume?.priceVolumeObservation) {
    reasons.push(`Volume context: ${volume.priceVolumeObservation}.`);
  }

  if (adx?.trendStrengthObservation) {
    reasons.push(`Trend strength: ${adx.trendStrengthObservation}.`);
  }

  let label = 'Mixed observations';
  if (positiveCount >= 2 && negativeCount === 0) {
    label = 'Positive technical observations';
  } else if (negativeCount >= 2 && positiveCount === 0) {
    label = 'Negative technical observations';
  }

  return {
    label,
    reasoning: reasons,
    disclaimer:
      'Educational research summary only. Technical observations describe historical chart structure and are never a guaranteed BUY or SELL recommendation.',
  };
}

module.exports = {
  generateCompleteAnalysisReport,
};
