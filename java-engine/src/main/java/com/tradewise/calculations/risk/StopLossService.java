package com.tradewise.calculations.risk;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

/**
 * Stop-Loss Calculator supporting Fixed %, Support/Resistance-based, ATR-based, and Manual stop placement
 * for both LONG and SHORT hypothetical trades.
 */
@Service
public class StopLossService {

    public enum Direction { LONG, SHORT }
    public enum Method { FIXED_PERCENT, SUPPORT_BASED, ATR_BASED, MANUAL }

    public record StopLossRequest(
            Direction direction,
            Method method,
            BigDecimal entryPrice,
            BigDecimal fixedPercent,
            BigDecimal supportOrResistanceLevel,
            BigDecimal bufferPercent,
            BigDecimal atr,
            BigDecimal atrMultiplier,
            BigDecimal manualStopLoss
    ) {}

    public record StopLossResult(
            Direction direction,
            Method method,
            BigDecimal entryPrice,
            BigDecimal stopLossPrice,
            BigDecimal riskPerShare,
            BigDecimal distancePercent,
            BigDecimal referenceLevel,
            String reasonForPlacement,
            String formula,
            String gapAndSlippageWarning
    ) {}

    public StopLossResult calculate(StopLossRequest req) {
        if (req == null || req.direction() == null || req.method() == null
                || req.entryPrice() == null || req.entryPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_STOP_INPUT", "direction, method, and positive entryPrice are required.");
        }

        BigDecimal entry = req.entryPrice();
        boolean isLong = req.direction() == Direction.LONG;
        BigDecimal stopLoss;
        BigDecimal refLevel = req.supportOrResistanceLevel();
        String reason;
        String formula;

        switch (req.method()) {
            case FIXED_PERCENT -> {
                if (req.fixedPercent() == null || req.fixedPercent().compareTo(BigDecimal.ZERO) <= 0
                        || req.fixedPercent().compareTo(BigDecimal.valueOf(100)) >= 0) {
                    throw new CalculationException("INVALID_PERCENT", "fixedPercent must be > 0 and < 100.");
                }
                BigDecimal frac = DecimalUtils.safeDivide(req.fixedPercent(), BigDecimal.valueOf(100), DecimalUtils.INTERMEDIATE_SCALE);
                stopLoss = isLong
                        ? entry.multiply(BigDecimal.ONE.subtract(frac))
                        : entry.multiply(BigDecimal.ONE.add(frac));
                reason = "Placed at a fixed " + req.fixedPercent() + "% distance " + (isLong ? "below" : "above") + " the hypothetical entry price.";
                formula = isLong
                        ? "Stop-Loss = Entry × (1 - Fixed% / 100); Risk/Share = Entry - Stop-Loss"
                        : "Stop-Loss = Entry × (1 + Fixed% / 100); Risk/Share = Stop-Loss - Entry";
            }
            case SUPPORT_BASED -> {
                if (refLevel == null || refLevel.compareTo(BigDecimal.ZERO) <= 0) {
                    throw new CalculationException("MISSING_LEVEL", "supportOrResistanceLevel is required for SUPPORT_BASED stop-loss.");
                }
                BigDecimal bufPct = req.bufferPercent() == null ? new BigDecimal("0.50") : req.bufferPercent();
                if (bufPct.compareTo(BigDecimal.ZERO) < 0 || bufPct.compareTo(BigDecimal.valueOf(20)) > 0) {
                    throw new CalculationException("INVALID_BUFFER", "bufferPercent must be between 0 and 20.");
                }
                BigDecimal bufFrac = DecimalUtils.safeDivide(bufPct, BigDecimal.valueOf(100), DecimalUtils.INTERMEDIATE_SCALE);
                stopLoss = isLong
                        ? refLevel.multiply(BigDecimal.ONE.subtract(bufFrac))
                        : refLevel.multiply(BigDecimal.ONE.add(bufFrac));
                reason = isLong
                        ? "Placed " + bufPct + "% below identified potential support (" + DecimalUtils.roundPrice(refLevel) + ") to allow minor wick noise."
                        : "Placed " + bufPct + "% above identified potential resistance (" + DecimalUtils.roundPrice(refLevel) + ") to allow minor wick noise.";
                formula = isLong
                        ? "Stop-Loss = Support × (1 - Buffer% / 100)"
                        : "Stop-Loss = Resistance × (1 + Buffer% / 100)";
            }
            case ATR_BASED -> {
                if (req.atr() == null || req.atr().compareTo(BigDecimal.ZERO) <= 0) {
                    throw new CalculationException("INVALID_ATR", "Positive ATR value is required for ATR_BASED stop-loss.");
                }
                BigDecimal mult = req.atrMultiplier() == null ? new BigDecimal("1.5") : req.atrMultiplier();
                if (mult.compareTo(BigDecimal.ZERO) <= 0) {
                    throw new CalculationException("INVALID_MULTIPLIER", "atrMultiplier must be positive.");
                }
                BigDecimal offset = req.atr().multiply(mult);
                stopLoss = isLong ? entry.subtract(offset) : entry.add(offset);
                reason = "Volatility-adjusted stop placed " + mult + "× ATR (" + DecimalUtils.roundPrice(req.atr()) + ") away from entry.";
                formula = isLong
                        ? "Stop-Loss = Entry - (ATR × Multiplier)"
                        : "Stop-Loss = Entry + (ATR × Multiplier)";
            }
            case MANUAL -> {
                if (req.manualStopLoss() == null || req.manualStopLoss().compareTo(BigDecimal.ZERO) <= 0) {
                    throw new CalculationException("INVALID_MANUAL_STOP", "Positive manualStopLoss is required.");
                }
                stopLoss = req.manualStopLoss();
                reason = "User-specified manual hypothetical stop-loss level.";
                formula = isLong ? "Risk/Share = Entry - Manual Stop-Loss" : "Risk/Share = Manual Stop-Loss - Entry";
            }
            default -> throw new CalculationException("UNSUPPORTED_METHOD", "Unsupported stop-loss method.");
        }

        if (stopLoss.compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_STOP_LOSS", "Calculated stop-loss must be greater than zero.");
        }
        if (isLong && stopLoss.compareTo(entry) >= 0) {
            throw new CalculationException("INVALID_STOP_LOSS", "For a LONG trade, stop-loss must be strictly below entry price.");
        }
        if (!isLong && stopLoss.compareTo(entry) <= 0) {
            throw new CalculationException("INVALID_STOP_LOSS", "For a SHORT trade, stop-loss must be strictly above entry price.");
        }

        BigDecimal riskPerShare = isLong ? entry.subtract(stopLoss) : stopLoss.subtract(entry);
        BigDecimal distPct = DecimalUtils.safeDivide(
                riskPerShare.multiply(BigDecimal.valueOf(100)),
                entry,
                DecimalUtils.INTERMEDIATE_SCALE
        );

        return new StopLossResult(
                req.direction(),
                req.method(),
                DecimalUtils.roundPrice(entry),
                DecimalUtils.roundPrice(stopLoss),
                DecimalUtils.roundPrice(riskPerShare),
                DecimalUtils.roundPercent(distPct),
                DecimalUtils.roundPrice(refLevel),
                reason,
                formula,
                "WARNING: Stop-loss orders do not guarantee execution at the exact trigger price. Overnight gaps, circuit limits, or rapid market movements can result in worse execution (adverse slippage)."
        );
    }
}
