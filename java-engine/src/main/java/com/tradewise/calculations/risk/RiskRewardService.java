package com.tradewise.calculations.risk;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

/**
 * Risk/Reward and Break-Even Win Rate Calculator (Section 13).
 */
@Service
public class RiskRewardService {

    public enum Direction { LONG, SHORT }

    public record RiskRewardRequest(
            Direction direction,
            BigDecimal entryPrice,
            BigDecimal stopLossPrice,
            BigDecimal targetPrice,
            Long quantity,
            BigDecimal estimatedCosts
    ) {}

    public record RiskRewardResult(
            Direction direction,
            BigDecimal riskPerShare,
            BigDecimal rewardPerShare,
            BigDecimal riskRewardRatio,
            String ratioDisplay,
            BigDecimal breakEvenWinRatePercent,
            long quantity,
            BigDecimal totalPlannedRisk,
            BigDecimal totalPotentialReward,
            BigDecimal estimatedCosts,
            BigDecimal estimatedNetRewardAtTarget,
            BigDecimal estimatedNetLossAtStop,
            String formula,
            String explanation
    ) {}

    public RiskRewardResult calculate(RiskRewardRequest req) {
        if (req == null || req.direction() == null || req.entryPrice() == null
                || req.stopLossPrice() == null || req.targetPrice() == null) {
            throw new CalculationException("NULL_INPUT", "direction, entryPrice, stopLossPrice, and targetPrice are required.");
        }
        if (req.entryPrice().compareTo(BigDecimal.ZERO) <= 0
                || req.stopLossPrice().compareTo(BigDecimal.ZERO) <= 0
                || req.targetPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_PRICE", "Entry, stop-loss, and target prices must be positive.");
        }

        boolean isLong = req.direction() == Direction.LONG;
        BigDecimal risk = isLong
                ? req.entryPrice().subtract(req.stopLossPrice())
                : req.stopLossPrice().subtract(req.entryPrice());
        BigDecimal reward = isLong
                ? req.targetPrice().subtract(req.entryPrice())
                : req.entryPrice().subtract(req.targetPrice());

        if (risk.compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_STOP_LOSS", "Stop-loss must produce positive risk for a " + req.direction() + " trade.");
        }
        if (reward.compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_TARGET", "Target must produce positive reward for a " + req.direction() + " trade.");
        }

        long qty = req.quantity() == null ? 1L : req.quantity();
        if (qty <= 0) {
            throw new CalculationException("INVALID_QUANTITY", "Quantity must be at least 1.");
        }
        BigDecimal costs = req.estimatedCosts() == null ? BigDecimal.ZERO : req.estimatedCosts();
        if (costs.compareTo(BigDecimal.ZERO) < 0) {
            throw new CalculationException("INVALID_COSTS", "Estimated costs cannot be negative.");
        }

        BigDecimal ratio = DecimalUtils.safeDivide(reward, risk, DecimalUtils.INTERMEDIATE_SCALE);
        BigDecimal breakEvenPct = DecimalUtils.safeDivide(
                risk.multiply(BigDecimal.valueOf(100)),
                risk.add(reward),
                DecimalUtils.INTERMEDIATE_SCALE
        );

        BigDecimal qtyDec = BigDecimal.valueOf(qty);
        BigDecimal totalRisk = risk.multiply(qtyDec);
        BigDecimal totalReward = reward.multiply(qtyDec);
        BigDecimal netReward = totalReward.subtract(costs);
        BigDecimal netLoss = totalRisk.add(costs);

        BigDecimal roundedRatio = DecimalUtils.roundRatio(ratio);

        return new RiskRewardResult(
                req.direction(),
                DecimalUtils.roundPrice(risk),
                DecimalUtils.roundPrice(reward),
                roundedRatio,
                "1 : " + roundedRatio.stripTrailingZeros().toPlainString(),
                DecimalUtils.roundPercent(breakEvenPct),
                qty,
                DecimalUtils.roundPrice(totalRisk),
                DecimalUtils.roundPrice(totalReward),
                DecimalUtils.roundPrice(costs),
                DecimalUtils.roundPrice(netReward),
                DecimalUtils.roundPrice(netLoss),
                isLong
                        ? "Risk = Entry - StopLoss; Reward = Target - Entry; R/R = Reward / Risk; Break-Even Win Rate = (Risk / (Risk + Reward)) × 100"
                        : "Risk = StopLoss - Entry; Reward = Entry - Target; R/R = Reward / Risk; Break-Even Win Rate = (Risk / (Risk + Reward)) × 100",
                "A higher reward-to-risk ratio lowers the mathematical break-even win rate before costs, but never guarantees a profitable strategy because wider targets are generally reached less frequently."
        );
    }
}
