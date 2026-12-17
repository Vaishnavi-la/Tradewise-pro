package com.tradewise.calculations.risk;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

/**
 * Opening Gap & Execution Slippage Analysis (Section 14).
 */
@Service
public class GapSlippageService {

    public enum OrderSide { BUY, SELL }

    public record GapRequest(BigDecimal previousClose, BigDecimal todayOpen) {}

    public record GapResult(
            BigDecimal previousClose,
            BigDecimal todayOpen,
            BigDecimal gapAmount,
            BigDecimal gapPercent,
            String classification,
            String formula,
            String explanation
    ) {}

    public record SlippageRequest(
            OrderSide side,
            BigDecimal expectedExecutionPrice,
            BigDecimal actualExecutionPrice,
            Long quantity
    ) {}

    public record SlippageResult(
            OrderSide side,
            BigDecimal expectedExecutionPrice,
            BigDecimal actualExecutionPrice,
            BigDecimal slippagePerShare,
            BigDecimal slippagePercent,
            BigDecimal totalSlippageImpact,
            boolean adverse,
            String classification,
            String formula,
            String explanation
    ) {}

    public GapResult calculateGap(GapRequest req) {
        if (req == null || req.previousClose() == null || req.todayOpen() == null) {
            throw new CalculationException("NULL_INPUT", "previousClose and todayOpen are required.");
        }
        if (req.previousClose().compareTo(BigDecimal.ZERO) <= 0 || req.todayOpen().compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_PRICE", "previousClose and todayOpen must be positive.");
        }

        BigDecimal gap = req.todayOpen().subtract(req.previousClose());
        BigDecimal gapPct = DecimalUtils.safeDivide(
                gap.multiply(BigDecimal.valueOf(100)),
                req.previousClose(),
                DecimalUtils.INTERMEDIATE_SCALE
        );

        int cmp = gap.compareTo(BigDecimal.ZERO);
        String classification = cmp > 0 ? "GAP_UP" : (cmp < 0 ? "GAP_DOWN" : "NO_OPENING_GAP");

        return new GapResult(
                DecimalUtils.roundPrice(req.previousClose()),
                DecimalUtils.roundPrice(req.todayOpen()),
                DecimalUtils.roundPrice(gap),
                DecimalUtils.roundPercent(gapPct),
                classification,
                "Gap = Today's Open - Previous Close; Gap % = (Gap / Previous Close) × 100",
                "Measures the overnight price jump between prior close and current open. Gaps can bypass resting stop-loss orders."
        );
    }

    public SlippageResult calculateSlippage(SlippageRequest req) {
        if (req == null || req.side() == null || req.expectedExecutionPrice() == null || req.actualExecutionPrice() == null) {
            throw new CalculationException("NULL_INPUT", "side, expectedExecutionPrice, and actualExecutionPrice are required.");
        }
        if (req.expectedExecutionPrice().compareTo(BigDecimal.ZERO) <= 0 || req.actualExecutionPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_PRICE", "Expected and actual execution prices must be positive.");
        }
        long qty = req.quantity() == null ? 1L : req.quantity();
        if (qty <= 0) {
            throw new CalculationException("INVALID_QUANTITY", "Quantity must be at least 1.");
        }

        BigDecimal slippage = req.actualExecutionPrice().subtract(req.expectedExecutionPrice());
        BigDecimal slippagePct = DecimalUtils.safeDivide(
                slippage.multiply(BigDecimal.valueOf(100)),
                req.expectedExecutionPrice(),
                DecimalUtils.INTERMEDIATE_SCALE
        );

        boolean adverse;
        String classification;
        String explanation;
        if (slippage.compareTo(BigDecimal.ZERO) == 0) {
            adverse = false;
            classification = "ZERO_SLIPPAGE";
            explanation = "Execution matched the expected price with zero slippage.";
        } else if (req.side() == OrderSide.BUY) {
            adverse = slippage.compareTo(BigDecimal.ZERO) > 0;
            classification = adverse ? "ADVERSE_BUY_SLIPPAGE" : "FAVORABLE_BUY_SLIPPAGE";
            explanation = adverse
                    ? "On a BUY order, paying more than expected (Actual > Expected) increases cost basis and reduces net expectancy."
                    : "On a BUY order, filling below the expected price improved entry cost.";
        } else {
            adverse = slippage.compareTo(BigDecimal.ZERO) < 0;
            classification = adverse ? "ADVERSE_SELL_SLIPPAGE" : "FAVORABLE_SELL_SLIPPAGE";
            explanation = adverse
                    ? "On a SELL order, receiving less than expected (Actual < Expected) reduces realized proceeds or deepens a stop-loss exit."
                    : "On a SELL order, filling above the expected price improved exit proceeds.";
        }

        BigDecimal totalImpact = slippage.abs().multiply(BigDecimal.valueOf(qty));

        return new SlippageResult(
                req.side(),
                DecimalUtils.roundPrice(req.expectedExecutionPrice()),
                DecimalUtils.roundPrice(req.actualExecutionPrice()),
                DecimalUtils.roundPrice(slippage),
                DecimalUtils.roundPercent(slippagePct),
                DecimalUtils.roundPrice(totalImpact),
                adverse,
                classification,
                "Slippage = Actual Execution Price - Expected Execution Price",
                explanation
        );
    }
}
