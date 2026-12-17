package com.tradewise.calculations.risk;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

/**
 * Hypothetical entry-price planning module (Section 9).
 * Evaluates structured entry zones and invalidation rules without recommending real trades.
 */
@Service
public class EntryCalculationService {

    public enum SetupType {
        BREAKOUT,
        BREAKOUT_RETEST,
        PULLBACK,
        SUPPORT_BASED,
        MOVING_AVERAGE_PULLBACK
    }

    public record EntryRequest(
            SetupType setupType,
            BigDecimal currentPrice,
            BigDecimal supportLevel,
            BigDecimal resistanceLevel,
            BigDecimal ema20,
            BigDecimal ema50,
            BigDecimal bufferPercent,
            BigDecimal manualEntryPrice,
            String volumeObservation
    ) {}

    public record EntryResult(
            SetupType setupType,
            BigDecimal currentPrice,
            BigDecimal relevantSupport,
            BigDecimal relevantResistance,
            BigDecimal ema20,
            BigDecimal ema50,
            String volumeObservation,
            BigDecimal possibleEntryZoneLow,
            BigDecimal possibleEntryZoneHigh,
            BigDecimal referenceEntryPrice,
            boolean manuallyAdjusted,
            String invalidationCondition,
            String formula,
            String explanation,
            String disclaimer
    ) {}

    public EntryResult calculate(EntryRequest req) {
        if (req == null || req.setupType() == null || req.currentPrice() == null
                || req.currentPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_ENTRY_INPUT", "setupType and positive currentPrice are required.");
        }

        BigDecimal bufferPct = req.bufferPercent() == null ? new BigDecimal("0.50") : req.bufferPercent();
        if (bufferPct.compareTo(BigDecimal.ZERO) < 0 || bufferPct.compareTo(BigDecimal.valueOf(10)) > 0) {
            throw new CalculationException("INVALID_BUFFER", "bufferPercent must be between 0 and 10.");
        }
        BigDecimal bufferFrac = DecimalUtils.safeDivide(bufferPct, BigDecimal.valueOf(100), DecimalUtils.INTERMEDIATE_SCALE);

        BigDecimal zoneLow;
        BigDecimal zoneHigh;
        BigDecimal reference;
        String invalidation;
        String formula;
        String explanation;

        switch (req.setupType()) {
            case BREAKOUT -> {
                requirePositive(req.resistanceLevel(), "resistanceLevel is required for BREAKOUT setup.");
                BigDecimal res = req.resistanceLevel();
                zoneLow = res.multiply(BigDecimal.ONE.add(bufferFrac));
                zoneHigh = res.multiply(BigDecimal.ONE.add(bufferFrac.multiply(BigDecimal.valueOf(2))));
                reference = zoneLow;
                invalidation = "Close back below the broken resistance level (" + DecimalUtils.roundPrice(res) + ") invalidates the breakout thesis.";
                formula = "Entry Zone = Resistance × (1 + Buffer%) to Resistance × (1 + 2 × Buffer%)";
                explanation = "A hypothetical breakout setup waits for price to clear nearby resistance with a small confirmation buffer and ideally supportive volume.";
            }
            case BREAKOUT_RETEST -> {
                requirePositive(req.resistanceLevel(), "resistanceLevel (prior breakout level) is required for BREAKOUT_RETEST setup.");
                BigDecimal lvl = req.resistanceLevel();
                zoneLow = lvl.multiply(BigDecimal.ONE.subtract(bufferFrac));
                zoneHigh = lvl.multiply(BigDecimal.ONE.add(bufferFrac));
                reference = lvl;
                invalidation = "Decisive close below " + DecimalUtils.roundPrice(zoneLow) + " indicates the prior resistance failed to hold as support.";
                formula = "Retest Zone = Prior Resistance ± Buffer%";
                explanation = "Evaluates a hypothetical retest of a broken resistance level acting as potential new support.";
            }
            case PULLBACK -> {
                BigDecimal anchor = req.ema20() != null ? req.ema20()
                        : (req.supportLevel() != null ? req.supportLevel() : req.currentPrice());
                requirePositive(anchor, "ema20 or supportLevel is required for PULLBACK setup.");
                zoneLow = anchor.multiply(BigDecimal.ONE.subtract(bufferFrac));
                zoneHigh = anchor.multiply(BigDecimal.ONE.add(bufferFrac));
                reference = anchor;
                BigDecimal floor = req.supportLevel() != null ? req.supportLevel() : zoneLow;
                invalidation = "Break below prior swing structure / " + DecimalUtils.roundPrice(floor) + " invalidates the pullback assumption.";
                formula = "Pullback Zone = Anchor (EMA 20 or Support) ± Buffer%";
                explanation = "Models a hypothetical retracement toward a reference trend anchor rather than chasing extended price moves.";
            }
            case SUPPORT_BASED -> {
                requirePositive(req.supportLevel(), "supportLevel is required for SUPPORT_BASED setup.");
                BigDecimal sup = req.supportLevel();
                zoneLow = sup;
                zoneHigh = sup.multiply(BigDecimal.ONE.add(bufferFrac.multiply(BigDecimal.valueOf(2))));
                reference = sup.multiply(BigDecimal.ONE.add(bufferFrac));
                invalidation = "Sustained close below support zone (" + DecimalUtils.roundPrice(sup) + ") invalidates support-based planning.";
                formula = "Support Entry Zone = Support to Support × (1 + 2 × Buffer%)";
                explanation = "Positions a hypothetical entry near a historical support area where buyers previously reacted.";
            }
            case MOVING_AVERAGE_PULLBACK -> {
                requirePositive(req.ema20(), "ema20 is required for MOVING_AVERAGE_PULLBACK setup.");
                BigDecimal anchor = req.ema20();
                BigDecimal lowerAnchor = req.ema50() != null ? anchor.min(req.ema50()) : anchor.multiply(BigDecimal.ONE.subtract(bufferFrac));
                zoneLow = lowerAnchor.multiply(BigDecimal.ONE.subtract(bufferFrac));
                zoneHigh = anchor.multiply(BigDecimal.ONE.add(bufferFrac));
                reference = anchor;
                invalidation = "Close decisively below " + DecimalUtils.roundPrice(zoneLow) + " invalidates the moving-average pullback zone.";
                formula = "MA Pullback Zone spans around EMA 20 (and EMA 50 when provided) ± Buffer%";
                explanation = "Uses dynamic moving-average levels to define a hypothetical pullback planning zone.";
            }
            default -> throw new CalculationException("UNSUPPORTED_SETUP", "Unsupported entry setup type.");
        }

        boolean manual = false;
        if (req.manualEntryPrice() != null) {
            if (req.manualEntryPrice().compareTo(BigDecimal.ZERO) <= 0) {
                throw new CalculationException("INVALID_MANUAL_ENTRY", "manualEntryPrice must be greater than zero.");
            }
            reference = req.manualEntryPrice();
            manual = true;
        }

        return new EntryResult(
                req.setupType(),
                DecimalUtils.roundPrice(req.currentPrice()),
                DecimalUtils.roundPrice(req.supportLevel()),
                DecimalUtils.roundPrice(req.resistanceLevel()),
                DecimalUtils.roundPrice(req.ema20()),
                DecimalUtils.roundPrice(req.ema50()),
                req.volumeObservation() == null ? "Not supplied" : req.volumeObservation(),
                DecimalUtils.roundPrice(zoneLow),
                DecimalUtils.roundPrice(zoneHigh),
                DecimalUtils.roundPrice(reference),
                manual,
                invalidation,
                formula,
                explanation,
                "Hypothetical planning calculation only. TradeWise Pro never recommends entering a real trade."
        );
    }

    private void requirePositive(BigDecimal value, String message) {
        if (value == null || value.compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("MISSING_REQUIRED_LEVEL", message);
        }
    }
}
