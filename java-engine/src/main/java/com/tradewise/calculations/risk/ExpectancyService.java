package com.tradewise.calculations.risk;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.exceptions.InsufficientDataException;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;

/**
 * Simulated Trading Expectancy & Performance Metrics (Sections 17 & 21):
 * Expectancy = (WinRate * AvgWin) - (LossRate * AvgLoss)
 */
@Service
public class ExpectancyService {

    public record ExpectancyRequest(
            List<BigDecimal> tradeProfitLosses
    ) {}

    public record ExpectancyResult(
            int totalTrades,
            int winningTrades,
            int losingTrades,
            int breakEvenTrades,
            BigDecimal winRatePercent,
            BigDecimal lossRatePercent,
            BigDecimal averageWin,
            BigDecimal averageLoss,
            BigDecimal profitFactor,
            BigDecimal expectancyPerTrade,
            BigDecimal netProfitLoss,
            String formula,
            String explanation
    ) {}

    public ExpectancyResult calculate(ExpectancyRequest req) {
        if (req == null || req.tradeProfitLosses() == null || req.tradeProfitLosses().isEmpty()) {
            throw new InsufficientDataException("At least 1 closed simulated trade P&L is required to calculate expectancy.");
        }

        int wins = 0;
        int losses = 0;
        int breakevens = 0;
        BigDecimal grossProfit = BigDecimal.ZERO;
        BigDecimal grossLossAbs = BigDecimal.ZERO;
        BigDecimal netPnl = BigDecimal.ZERO;

        for (BigDecimal pnl : req.tradeProfitLosses()) {
            if (pnl == null) {
                throw new CalculationException("NULL_PNL", "Trade profit/loss entries cannot contain null values.");
            }
            netPnl = netPnl.add(pnl);
            int cmp = pnl.compareTo(BigDecimal.ZERO);
            if (cmp > 0) {
                wins++;
                grossProfit = grossProfit.add(pnl);
            } else if (cmp < 0) {
                losses++;
                grossLossAbs = grossLossAbs.add(pnl.abs());
            } else {
                breakevens++;
            }
        }

        int total = req.tradeProfitLosses().size();
        BigDecimal totalDec = BigDecimal.valueOf(total);

        BigDecimal winRate = DecimalUtils.safeDivide(BigDecimal.valueOf(wins), totalDec, DecimalUtils.INTERMEDIATE_SCALE);
        BigDecimal lossRate = DecimalUtils.safeDivide(BigDecimal.valueOf(losses), totalDec, DecimalUtils.INTERMEDIATE_SCALE);

        BigDecimal avgWin = wins == 0
                ? BigDecimal.ZERO
                : DecimalUtils.safeDivide(grossProfit, BigDecimal.valueOf(wins), DecimalUtils.INTERMEDIATE_SCALE);
        BigDecimal avgLoss = losses == 0
                ? BigDecimal.ZERO
                : DecimalUtils.safeDivide(grossLossAbs, BigDecimal.valueOf(losses), DecimalUtils.INTERMEDIATE_SCALE);

        BigDecimal expectancy = winRate.multiply(avgWin).subtract(lossRate.multiply(avgLoss));
        BigDecimal profitFactor = grossLossAbs.compareTo(BigDecimal.ZERO) == 0
                ? null
                : DecimalUtils.roundRatio(DecimalUtils.safeDivide(grossProfit, grossLossAbs, DecimalUtils.INTERMEDIATE_SCALE));

        return new ExpectancyResult(
                total,
                wins,
                losses,
                breakevens,
                DecimalUtils.roundPercent(winRate.multiply(BigDecimal.valueOf(100))),
                DecimalUtils.roundPercent(lossRate.multiply(BigDecimal.valueOf(100))),
                DecimalUtils.roundPrice(avgWin),
                DecimalUtils.roundPrice(avgLoss),
                profitFactor,
                DecimalUtils.roundPrice(expectancy),
                DecimalUtils.roundPrice(netPnl),
                "Expectancy = (Win Rate × Average Win) - (Loss Rate × Average Loss); Profit Factor = Gross Profit / |Gross Loss|",
                "Summarizes average simulated profit or loss per trade across historical paper trades. Past simulated expectancy does not predict future live performance."
        );
    }
}
