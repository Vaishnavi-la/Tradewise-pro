package com.tradewise.calculations.risk;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

/**
 * Target Price Calculator supporting Fixed %, Risk/Reward Multiple, Resistance/Support-based, ATR-based, and Manual targets.
 */
@Service
public class TargetPriceService {

    public enum Direction { LONG, SHORT }
    public enum Method { FIXED_PERCENT, RISK_REWARD, RESISTANCE_BASED, ATR_BASED, MANUAL }

    public record TargetRequest(
            Direction direction,
            Method method,
            BigDecimal entryPrice,
            BigDecimal stopLossPrice,
            BigDecimal fixedPercent,
            BigDecimal rewardMultiple,
            BigDecimal resistanceOrSupportLevel,
            BigDecimal atr,
            BigDecimal atrMultiplier,
            BigDecimal manualTarget
    ) {}

    public record TargetResult(
            Direction direction,
            Method method,
            BigDecimal entryPrice,
            BigDecimal targetPrice,
            BigDecimal potentialRewardPerShare,
            BigDecimal distancePercent,
            BigDecimal riskRewardRatio,
            BigDecimal referenceZone,
            String formula,
            String explanation
    ) {}

    public TargetResult calculate(TargetRequest req) {
        if (req == null || req.direction() == null || req.method() == null
                || req.entryPrice() == null || req.entryPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_TARGET_INPUT", "direction, method, and positive entryPrice are required.");
        }

        BigDecimal entry = req.entryPrice();
        boolean isLong = req.direction() == Direction.LONG;
        BigDecimal riskPerShare = null;

        if (req.stopLossPrice() != null) {
            riskPerShare = isLong ? entry.subtract(req.stopLossPrice()) : req.stopLossPrice().subtract(entry);
            if (riskPerShare.compareTo(BigDecimal.ZERO) <= 0) {
                throw new CalculationException("INVALID_STOP_LOSS", "Stop-loss is on the wrong side of entry for " + req.direction() + " trade.");
            }
        }

        BigDecimal target;
        String formula;
        String explanation;

        switch (req.method()) {
            case FIXED_PERCENT -> {
                if (req.fixedPercent() == null || req.fixedPercent().compareTo(BigDecimal.ZERO) <= 0) {
                    throw new CalculationException("INVALID_PERCENT", "fixedPercent must be positive.");
                }
                BigDecimal frac = DecimalUtils.safeDivide(req.fixedPercent(), BigDecimal.valueOf(100), DecimalUtils.INTERMEDIATE_SCALE);
                target = isLong
                        ? entry.multiply(BigDecimal.ONE.add(frac))
                        : entry.multiply(BigDecimal.ONE.subtract(frac));
                formula = isLong ? "Target = Entry × (1 + Target% / 100)" : "Target = Entry × (1 - Target% / 100)";
                explanation = "Hypothetical fixed percentage objective from entry price.";
            }
            case RISK_REWARD -> {
                if (riskPerShare == null) {
                    throw new CalculationException("MISSING_STOP_LOSS", "stopLossPrice is required for RISK_REWARD target calculation.");
                }
                if (req.rewardMultiple() == null || req.rewardMultiple().compareTo(BigDecimal.ZERO) <= 0) {
                    throw new CalculationException("INVALID_MULTIPLE", "rewardMultiple must be positive.");
                }
                BigDecimal rewardOffset = riskPerShare.multiply(req.rewardMultiple());
                target = isLong ? entry.add(rewardOffset) : entry.subtract(rewardOffset);
                formula = isLong
                        ? "Target = Entry + (Risk Per Share × Reward Multiple)"
                        : "Target = Entry - (Risk Per Share × Reward Multiple)";
                explanation = "Projects a " + req.rewardMultiple() + "R hypothetical target relative to planned risk per share.";
            }
            case RESISTANCE_BASED -> {
                if (req.resistanceOrSupportLevel() == null || req.resistanceOrSupportLevel().compareTo(BigDecimal.ZERO) <= 0) {
                    throw new CalculationException("MISSING_LEVEL", "resistanceOrSupportLevel is required for RESISTANCE_BASED target.");
                }
                target = req.resistanceOrSupportLevel();
                formula = "Target = Identified Potential Resistance (Long) or Support (Short) Zone";
                explanation = "Aligns hypothetical exit planning with a nearby historical reaction zone.";
            }
            case ATR_BASED -> {
                if (req.atr() == null || req.atr().compareTo(BigDecimal.ZERO) <= 0) {
                    throw new CalculationException("INVALID_ATR", "Positive ATR is required for ATR_BASED target.");
                }
                BigDecimal mult = req.atrMultiplier() == null ? new BigDecimal("3.0") : req.atrMultiplier();
                if (mult.compareTo(BigDecimal.ZERO) <= 0) {
                    throw new CalculationException("INVALID_MULTIPLIER", "atrMultiplier must be positive.");
                }
                BigDecimal offset = req.atr().multiply(mult);
                target = isLong ? entry.add(offset) : entry.subtract(offset);
                formula = isLong ? "Target = Entry + (ATR × Multiplier)" : "Target = Entry - (ATR × Multiplier)";
                explanation = "Volatility-scaled hypothetical target set at " + mult + "× ATR from entry.";
            }
            case MANUAL -> {
                if (req.manualTarget() == null || req.manualTarget().compareTo(BigDecimal.ZERO) <= 0) {
                    throw new CalculationException("INVALID_MANUAL_TARGET", "Positive manualTarget is required.");
                }
                target = req.manualTarget();
                formula = isLong ? "Reward/Share = Manual Target - Entry" : "Reward/Share = Entry - Manual Target";
                explanation = "User-specified manual hypothetical target price.";
            }
            default -> throw new CalculationException("UNSUPPORTED_METHOD", "Unsupported target method.");
        }

        if (target.compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_TARGET", "Calculated target price must be greater than zero.");
        }
        if (isLong && target.compareTo(entry) <= 0) {
            throw new CalculationException("INVALID_TARGET", "For a LONG trade, target price must be strictly above entry price.");
        }
        if (!isLong && target.compareTo(entry) >= 0) {
            throw new CalculationException("INVALID_TARGET", "For a SHORT trade, target price must be strictly below entry price.");
        }

        BigDecimal rewardPerShare = isLong ? target.subtract(entry) : entry.subtract(target);
        BigDecimal distPct = DecimalUtils.safeDivide(
                rewardPerShare.multiply(BigDecimal.valueOf(100)),
                entry,
                DecimalUtils.INTERMEDIATE_SCALE
        );
        BigDecimal rrRatio = riskPerShare == null
                ? null
                : DecimalUtils.roundRatio(DecimalUtils.safeDivide(rewardPerShare, riskPerShare, DecimalUtils.INTERMEDIATE_SCALE));

        return new TargetResult(
                req.direction(),
                req.method(),
                DecimalUtils.roundPrice(entry),
                DecimalUtils.roundPrice(target),
                DecimalUtils.roundPrice(rewardPerShare),
                DecimalUtils.roundPercent(distPct),
                rrRatio,
                DecimalUtils.roundPrice(req.resistanceOrSupportLevel()),
                formula,
                explanation
        );
    }
}
