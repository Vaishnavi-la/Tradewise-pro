package com.tradewise.calculations.risk;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

/**
 * Position Sizing Calculator (Section 12):
 * Risk Budget = Capital * (Risk% / 100)
 * Risk Per Share = |Entry - Stop-Loss|
 * Quantity = floor(Risk Budget / Risk Per Share), capped by capital affordability.
 */
@Service
public class PositionSizingService {

    public record PositionSizeRequest(
            BigDecimal accountCapital,
            BigDecimal riskPercent,
            BigDecimal entryPrice,
            BigDecimal stopLossPrice,
            BigDecimal estimatedTransactionCosts
    ) {}

    public record PositionSizeResult(
            BigDecimal accountCapital,
            BigDecimal riskPercent,
            BigDecimal riskBudget,
            BigDecimal riskPerShare,
            long riskBasedQuantity,
            long adjustedQuantity,
            boolean affordabilityCapApplied,
            BigDecimal investmentValue,
            BigDecimal plannedRiskAmount,
            BigDecimal estimatedTransactionCosts,
            BigDecimal remainingCapital,
            BigDecimal capitalUtilizationPercent,
            List<String> warnings,
            String formula,
            String explanation
    ) {}

    public PositionSizeResult calculate(PositionSizeRequest req) {
        if (req == null || req.accountCapital() == null || req.riskPercent() == null
                || req.entryPrice() == null || req.stopLossPrice() == null) {
            throw new CalculationException("NULL_INPUT", "accountCapital, riskPercent, entryPrice, and stopLossPrice are required.");
        }
        if (req.accountCapital().compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_CAPITAL", "Account capital must be greater than zero.");
        }
        if (req.riskPercent().compareTo(BigDecimal.ZERO) <= 0 || req.riskPercent().compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new CalculationException("INVALID_RISK_PERCENT", "Risk percentage must be > 0 and <= 100.");
        }
        if (req.entryPrice().compareTo(BigDecimal.ZERO) <= 0 || req.stopLossPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_PRICE", "Entry and stop-loss prices must be greater than zero.");
        }

        BigDecimal costs = req.estimatedTransactionCosts() == null ? BigDecimal.ZERO : req.estimatedTransactionCosts();
        if (costs.compareTo(BigDecimal.ZERO) < 0) {
            throw new CalculationException("INVALID_COSTS", "Estimated transaction costs cannot be negative.");
        }

        BigDecimal riskPerShare = req.entryPrice().subtract(req.stopLossPrice()).abs();
        if (riskPerShare.compareTo(BigDecimal.ZERO) == 0) {
            throw new CalculationException("INVALID_STOP_LOSS", "Stop-loss price cannot equal entry price (risk per share would be zero).");
        }

        BigDecimal riskBudget = DecimalUtils.safeDivide(
                req.accountCapital().multiply(req.riskPercent()),
                BigDecimal.valueOf(100),
                DecimalUtils.INTERMEDIATE_SCALE
        );

        BigDecimal effectiveRiskBudget = riskBudget.subtract(costs).max(BigDecimal.ZERO);
        long riskBasedQty = effectiveRiskBudget.divide(riskPerShare, 0, RoundingMode.FLOOR).longValue();

        BigDecimal spendableCapital = req.accountCapital().subtract(costs).max(BigDecimal.ZERO);
        long maxAffordableQty = spendableCapital.divide(req.entryPrice(), 0, RoundingMode.FLOOR).longValue();

        boolean capApplied = riskBasedQty > maxAffordableQty;
        long adjustedQty = Math.min(riskBasedQty, maxAffordableQty);

        BigDecimal qtyDec = BigDecimal.valueOf(adjustedQty);
        BigDecimal investmentValue = qtyDec.multiply(req.entryPrice());
        BigDecimal plannedRisk = qtyDec.multiply(riskPerShare).add(adjustedQty > 0 ? costs : BigDecimal.ZERO);
        BigDecimal remainingCapital = req.accountCapital().subtract(investmentValue).subtract(adjustedQty > 0 ? costs : BigDecimal.ZERO);
        BigDecimal utilizationPct = DecimalUtils.safeDivide(
                investmentValue.multiply(BigDecimal.valueOf(100)),
                req.accountCapital(),
                DecimalUtils.INTERMEDIATE_SCALE
        );

        List<String> warnings = new ArrayList<>();
        if (adjustedQty == 0) {
            warnings.add("INSUFFICIENT_CAPITAL_OR_RISK_BUDGET: Calculated whole-share quantity is 0 under the specified risk budget, capital, and transaction costs.");
        }
        if (capApplied) {
            warnings.add("AFFORDABILITY_CAP_APPLIED: Risk-based quantity (" + riskBasedQty + ") exceeded available capital; reduced to " + adjustedQty + " shares.");
        }
        if (utilizationPct.compareTo(BigDecimal.valueOf(25)) > 0) {
            warnings.add("CONCENTRATION_RISK: Position utilizes " + DecimalUtils.roundPercent(utilizationPct) + "% of total account capital in a single security.");
        }
        if (req.riskPercent().compareTo(BigDecimal.valueOf(2)) > 0) {
            warnings.add("ELEVATED_RISK_PERCENT: Risk percentage exceeds 2% of capital. Note that no single risk percentage is universally suitable for every trader.");
        }
        warnings.add("GAP_AND_SLIPPAGE_NOTICE: Actual losses can exceed planned risk if price gaps through the stop-loss or experiences execution slippage.");

        return new PositionSizeResult(
                DecimalUtils.roundPrice(req.accountCapital()),
                DecimalUtils.roundPercent(req.riskPercent()),
                DecimalUtils.roundPrice(riskBudget),
                DecimalUtils.roundPrice(riskPerShare),
                riskBasedQty,
                adjustedQty,
                capApplied,
                DecimalUtils.roundPrice(investmentValue),
                DecimalUtils.roundPrice(plannedRisk),
                DecimalUtils.roundPrice(costs),
                DecimalUtils.roundPrice(remainingCapital),
                DecimalUtils.roundPercent(utilizationPct),
                warnings,
                "Risk Budget = Capital × Risk% / 100; Risk/Share = |Entry - StopLoss|; Qty = floor((Risk Budget - Costs) / Risk/Share), capped by floor((Capital - Costs) / Entry)",
                "Computes whole-share position size for a user-selected risk percentage. Appropriate risk tolerance varies by individual and is never assumed automatically."
        );
    }
}
