package com.tradewise.calculations;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.exceptions.InsufficientDataException;
import com.tradewise.calculations.risk.*;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class RiskAndCalculatorsTest {

    private final EntryCalculationService entryService = new EntryCalculationService();
    private final StopLossService stopLossService = new StopLossService();
    private final TargetPriceService targetService = new TargetPriceService();
    private final PositionSizingService positionSizingService = new PositionSizingService();
    private final RiskRewardService riskRewardService = new RiskRewardService();
    private final GapSlippageService gapSlippageService = new GapSlippageService();
    private final ExpectancyService expectancyService = new ExpectancyService();
    private final TradingCostService tradingCostService = new TradingCostService();

    @Test
    void entryCalculatorSupportsBreakoutAndManualOverride() {
        var req = new EntryCalculationService.EntryRequest(
                EntryCalculationService.SetupType.BREAKOUT,
                new BigDecimal("198"),
                new BigDecimal("185"),
                new BigDecimal("200"),
                new BigDecimal("195"),
                new BigDecimal("190"),
                new BigDecimal("0.5"),
                null,
                "Relative volume 1.8x"
        );
        var res = entryService.calculate(req);
        assertEquals(new BigDecimal("201.0000"), res.possibleEntryZoneLow());
        assertEquals(new BigDecimal("202.0000"), res.possibleEntryZoneHigh());
        assertFalse(res.manuallyAdjusted());

        var manualReq = new EntryCalculationService.EntryRequest(
                EntryCalculationService.SetupType.SUPPORT_BASED,
                new BigDecimal("198"),
                new BigDecimal("185"),
                new BigDecimal("200"),
                null, null, null,
                new BigDecimal("186.50"),
                null
        );
        var manualRes = entryService.calculate(manualReq);
        assertTrue(manualRes.manuallyAdjusted());
        assertEquals(new BigDecimal("186.5000"), manualRes.referenceEntryPrice());
    }

    @Test
    void stopLossHandlesAtrLongAndShortAndRejectsWrongSide() {
        var longAtr = stopLossService.calculate(new StopLossService.StopLossRequest(
                StopLossService.Direction.LONG,
                StopLossService.Method.ATR_BASED,
                new BigDecimal("200"),
                null, null, null,
                new BigDecimal("5"),
                new BigDecimal("2"),
                null
        ));
        assertEquals(new BigDecimal("190.0000"), longAtr.stopLossPrice());
        assertEquals(new BigDecimal("10.0000"), longAtr.riskPerShare());
        assertEquals(new BigDecimal("5.0000"), longAtr.distancePercent());

        var shortAtr = stopLossService.calculate(new StopLossService.StopLossRequest(
                StopLossService.Direction.SHORT,
                StopLossService.Method.ATR_BASED,
                new BigDecimal("200"),
                null, null, null,
                new BigDecimal("5"),
                new BigDecimal("2"),
                null
        ));
        assertEquals(new BigDecimal("210.0000"), shortAtr.stopLossPrice());
        assertEquals(new BigDecimal("10.0000"), shortAtr.riskPerShare());

        // Invalid manual stop-loss above entry for LONG
        assertThrows(CalculationException.class, () -> stopLossService.calculate(
                new StopLossService.StopLossRequest(
                        StopLossService.Direction.LONG,
                        StopLossService.Method.MANUAL,
                        new BigDecimal("200"),
                        null, null, null, null, null,
                        new BigDecimal("205")
                )
        ));
    }

    @Test
    void targetCalculatorMatchesSpecExampleAndRejectsInvalidTarget() {
        // Spec example: Entry=200, Stop=190, Risk=10, RewardMultiple=2 -> Target=220
        var res = targetService.calculate(new TargetPriceService.TargetRequest(
                TargetPriceService.Direction.LONG,
                TargetPriceService.Method.RISK_REWARD,
                new BigDecimal("200"),
                new BigDecimal("190"),
                null,
                new BigDecimal("2"),
                null, null, null, null
        ));
        assertEquals(new BigDecimal("220.0000"), res.targetPrice());
        assertEquals(new BigDecimal("20.0000"), res.potentialRewardPerShare());
        assertEquals(new BigDecimal("2.0000"), res.riskRewardRatio());

        // Invalid target below entry for LONG
        assertThrows(CalculationException.class, () -> targetService.calculate(
                new TargetPriceService.TargetRequest(
                        TargetPriceService.Direction.LONG,
                        TargetPriceService.Method.MANUAL,
                        new BigDecimal("200"),
                        new BigDecimal("190"),
                        null, null, null, null, null,
                        new BigDecimal("195")
                )
        ));
    }

    @Test
    void positionSizingFloorsQuantityAppliesAffordabilityCapAndRejectsZeroRisk() {
        // Capital=100000, Risk=1% -> RiskBudget=1000, Entry=200, Stop=190 -> Risk/Share=10 -> Qty=100, Value=20000
        var normal = positionSizingService.calculate(new PositionSizingService.PositionSizeRequest(
                new BigDecimal("100000"),
                new BigDecimal("1"),
                new BigDecimal("200"),
                new BigDecimal("190"),
                BigDecimal.ZERO
        ));
        assertEquals(100L, normal.adjustedQuantity());
        assertFalse(normal.affordabilityCapApplied());
        assertEquals(new BigDecimal("20000.0000"), normal.investmentValue());
        assertEquals(new BigDecimal("80000.0000"), normal.remainingCapital());

        // Very tight stop (Entry=200, Stop=199.5 -> Risk/Share=0.5 -> riskBasedQty=2000, affordable=500)
        var capped = positionSizingService.calculate(new PositionSizingService.PositionSizeRequest(
                new BigDecimal("100000"),
                new BigDecimal("1"),
                new BigDecimal("200"),
                new BigDecimal("199.5"),
                BigDecimal.ZERO
        ));
        assertEquals(2000L, capped.riskBasedQuantity());
        assertEquals(500L, capped.adjustedQuantity());
        assertTrue(capped.affordabilityCapApplied());

        // Stop equals entry -> division by zero guarded
        assertThrows(CalculationException.class, () -> positionSizingService.calculate(
                new PositionSizingService.PositionSizeRequest(
                        new BigDecimal("100000"),
                        new BigDecimal("1"),
                        new BigDecimal("200"),
                        new BigDecimal("200"),
                        BigDecimal.ZERO
                )
        ));
    }

    @Test
    void riskRewardComputesRatioAndBreakEvenWinRateForLongAndShort() {
        var longRes = riskRewardService.calculate(new RiskRewardService.RiskRewardRequest(
                RiskRewardService.Direction.LONG,
                new BigDecimal("200"),
                new BigDecimal("190"),
                new BigDecimal("220"),
                10L,
                new BigDecimal("25")
        ));
        assertEquals(new BigDecimal("10.0000"), longRes.riskPerShare());
        assertEquals(new BigDecimal("20.0000"), longRes.rewardPerShare());
        assertEquals(new BigDecimal("2.0000"), longRes.riskRewardRatio());
        assertEquals(new BigDecimal("33.3333"), longRes.breakEvenWinRatePercent());
        assertEquals(new BigDecimal("175.0000"), longRes.estimatedNetRewardAtTarget());
        assertEquals(new BigDecimal("125.0000"), longRes.estimatedNetLossAtStop());

        var shortRes = riskRewardService.calculate(new RiskRewardService.RiskRewardRequest(
                RiskRewardService.Direction.SHORT,
                new BigDecimal("200"),
                new BigDecimal("210"),
                new BigDecimal("170"),
                1L,
                BigDecimal.ZERO
        ));
        assertEquals(new BigDecimal("3.0000"), shortRes.riskRewardRatio());
        assertEquals(new BigDecimal("25.0000"), shortRes.breakEvenWinRatePercent());
    }

    @Test
    void gapAndSlippageClassifyDirectionsCorrectly() {
        var gapUp = gapSlippageService.calculateGap(new GapSlippageService.GapRequest(
                new BigDecimal("100"), new BigDecimal("105")
        ));
        assertEquals("GAP_UP", gapUp.classification());
        assertEquals(new BigDecimal("5.0000"), gapUp.gapPercent());

        var noGap = gapSlippageService.calculateGap(new GapSlippageService.GapRequest(
                new BigDecimal("100"), new BigDecimal("100")
        ));
        assertEquals("NO_OPENING_GAP", noGap.classification());

        // Adverse buy slippage: expected 100, paid 102
        var buySlip = gapSlippageService.calculateSlippage(new GapSlippageService.SlippageRequest(
                GapSlippageService.OrderSide.BUY, new BigDecimal("100"), new BigDecimal("102"), 50L
        ));
        assertTrue(buySlip.adverse());
        assertEquals("ADVERSE_BUY_SLIPPAGE", buySlip.classification());
        assertEquals(new BigDecimal("100.0000"), buySlip.totalSlippageImpact());

        // Adverse sell slippage: expected 100, received 98
        var sellSlip = gapSlippageService.calculateSlippage(new GapSlippageService.SlippageRequest(
                GapSlippageService.OrderSide.SELL, new BigDecimal("100"), new BigDecimal("98"), 50L
        ));
        assertTrue(sellSlip.adverse());
        assertEquals("ADVERSE_SELL_SLIPPAGE", sellSlip.classification());
    }

    @Test
    void expectancyCalculatesMetricsAndHandlesAllWinsWithoutZeroDivision() {
        // 2 wins (+200, +400 -> avgWin=300, winRate=0.5), 2 losses (-100, -100 -> avgLoss=100, lossRate=0.5)
        // Expectancy = (0.5 * 300) - (0.5 * 100) = 100; Profit Factor = 600 / 200 = 3.0
        var res = expectancyService.calculate(new ExpectancyService.ExpectancyRequest(
                List.of(new BigDecimal("200"), new BigDecimal("400"), new BigDecimal("-100"), new BigDecimal("-100"))
        ));
        assertEquals(new BigDecimal("50.0000"), res.winRatePercent());
        assertEquals(new BigDecimal("100.0000"), res.expectancyPerTrade());
        assertEquals(new BigDecimal("3.0000"), res.profitFactor());
        assertEquals(new BigDecimal("400.0000"), res.netProfitLoss());

        // All wins: profitFactor safely null instead of division by zero
        var allWins = expectancyService.calculate(new ExpectancyService.ExpectancyRequest(
                List.of(new BigDecimal("150"), new BigDecimal("250"))
        ));
        assertNull(allWins.profitFactor());
        assertEquals(new BigDecimal("200.0000"), allWins.expectancyPerTrade());

        assertThrows(InsufficientDataException.class, () ->
                expectancyService.calculate(new ExpectancyService.ExpectancyRequest(List.of())));
    }

    @Test
    void tradingCostComputesRoundTripCostsBreakevenAndNetPnl() {
        // Buy 100 @ 200 (20000), Sell 100 @ 220 (22000) -> Turnover=42000, Gross=+2000
        // Brokerage=20/order -> 40 + 18% GST (7.20) = 47.20; Statutory 0.1% of 42000 = 42.00 -> Total=89.20
        var res = tradingCostService.calculate(new TradingCostService.TradingCostRequest(
                new BigDecimal("200"),
                new BigDecimal("220"),
                100L,
                new BigDecimal("20"),
                new BigDecimal("0.1"),
                new BigDecimal("18")
        ));
        assertEquals(new BigDecimal("42000.0000"), res.totalTurnover());
        assertEquals(new BigDecimal("89.2000"), res.totalEstimatedCosts());
        assertEquals(new BigDecimal("0.8920"), res.breakevenPointsPerShare());
        assertEquals(new BigDecimal("1910.8000"), res.netProfitLoss());

        assertThrows(CalculationException.class, () -> tradingCostService.calculate(
                new TradingCostService.TradingCostRequest(
                        new BigDecimal("200"), new BigDecimal("220"), 0L,
                        BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO
                )
        ));
    }
}
