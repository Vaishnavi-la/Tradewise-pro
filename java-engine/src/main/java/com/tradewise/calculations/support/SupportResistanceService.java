package com.tradewise.calculations.support;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.indicators.EMAService;
import com.tradewise.calculations.models.CandleDto;
import com.tradewise.calculations.utils.CandleValidator;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Automatic Potential Support & Resistance Detection:
 * - Causal Swing Highs & Swing Lows (explicitly reporting lookback confirmation delay)
 * - Clustered Horizontal Support & Resistance Zones
 * - Potential Rising Support Trendline & Declining Resistance Trendline
 * - Moving Average Reaction Areas (EMA 20 & EMA 50)
 * - Traditional Pivot Points from the previous completed candle
 */
@Service
public class SupportResistanceService {

    private final PivotPointService pivotPointService;
    private final EMAService emaService;

    public SupportResistanceService(PivotPointService pivotPointService, EMAService emaService) {
        this.pivotPointService = pivotPointService;
        this.emaService = emaService;
    }

    public record SwingPoint(
            int candleIndex,
            String pivotTimestamp,
            String confirmedAtTimestamp,
            BigDecimal price,
            String type
    ) {}

    public record PriceZone(
            String type,
            BigDecimal lowerBound,
            BigDecimal upperBound,
            BigDecimal midpoint,
            int touches,
            String mostRecentReaction,
            BigDecimal distanceFromCurrentPercent,
            String significance,
            boolean potentialBreakoutLevel
    ) {}

    public record TrendlineObservation(
            String type,
            String startTimestamp,
            BigDecimal startPrice,
            String endTimestamp,
            BigDecimal endPrice,
            BigDecimal projectedCurrentValue,
            BigDecimal slopePerCandle,
            String explanation
    ) {}

    public record MovingAverageReaction(
            String indicator,
            BigDecimal currentLevel,
            int historicalTouches,
            BigDecimal distanceFromCurrentPercent,
            String observation
    ) {}

    public record SupportResistanceResult(
            BigDecimal currentPrice,
            int swingLookback,
            BigDecimal clusterTolerancePercent,
            List<SwingPoint> swingHighs,
            List<SwingPoint> swingLows,
            List<PriceZone> potentialSupportZones,
            List<PriceZone> potentialResistanceZones,
            TrendlineObservation trendlineSupport,
            TrendlineObservation trendlineResistance,
            List<MovingAverageReaction> movingAverageLevels,
            PivotPointService.PivotPointResult pivotPoints,
            String confirmationDelayExplanation,
            String disclaimer
    ) {}

    public SupportResistanceResult detect(List<CandleDto> candles, int swingLookback, BigDecimal clusterTolerancePercent) {
        CandleValidator.validatePeriod(swingLookback, 1, "swingLookback");
        int minCandles = (2 * swingLookback) + 1;
        CandleValidator.validateCandles(candles, minCandles, "Support/Resistance Detection");

        BigDecimal tolerancePct = clusterTolerancePercent == null ? new BigDecimal("0.75") : clusterTolerancePercent;
        if (tolerancePct.compareTo(BigDecimal.ZERO) <= 0 || tolerancePct.compareTo(BigDecimal.valueOf(10)) > 0) {
            throw new CalculationException("INVALID_TOLERANCE", "clusterTolerancePercent must be > 0 and <= 10.");
        }

        int n = candles.size();
        BigDecimal currentPrice = DecimalUtils.roundPrice(candles.get(n - 1).close());

        List<SwingPoint> swingHighs = new ArrayList<>();
        List<SwingPoint> swingLows = new ArrayList<>();

        // Strict causal confirmation: index i is only confirmed once candle i + swingLookback has closed.
        for (int i = swingLookback; i < n - swingLookback; i++) {
            CandleDto candidate = candles.get(i);
            boolean isHigh = true;
            boolean isLow = true;

            for (int j = i - swingLookback; j <= i + swingLookback; j++) {
                if (j == i) continue;
                if (candles.get(j).high().compareTo(candidate.high()) >= 0) {
                    isHigh = false;
                }
                if (candles.get(j).low().compareTo(candidate.low()) <= 0) {
                    isLow = false;
                }
            }

            String confirmedAt = candles.get(i + swingLookback).timestamp();
            if (isHigh) {
                swingHighs.add(new SwingPoint(i, candidate.timestamp(), confirmedAt, DecimalUtils.roundPrice(candidate.high()), "SWING_HIGH"));
            }
            if (isLow) {
                swingLows.add(new SwingPoint(i, candidate.timestamp(), confirmedAt, DecimalUtils.roundPrice(candidate.low()), "SWING_LOW"));
            }
        }

        List<PriceZone> supportZones = clusterIntoZones(swingLows, candles, currentPrice, tolerancePct, "POTENTIAL_SUPPORT");
        List<PriceZone> resistanceZones = clusterIntoZones(swingHighs, candles, currentPrice, tolerancePct, "POTENTIAL_RESISTANCE");

        TrendlineObservation risingSupport = buildTrendline(swingLows, n - 1, true);
        TrendlineObservation decliningResistance = buildTrendline(swingHighs, n - 1, false);

        List<MovingAverageReaction> maLevels = buildMovingAverageReactions(candles, currentPrice, tolerancePct);

        CandleDto priorCompleted = candles.size() >= 2 ? candles.get(n - 2) : candles.get(n - 1);
        PivotPointService.PivotPointResult pivots = pivotPointService.calculate(
                priorCompleted.high(), priorCompleted.low(), priorCompleted.close()
        );

        return new SupportResistanceResult(
                currentPrice,
                swingLookback,
                DecimalUtils.roundPercent(tolerancePct),
                swingHighs,
                swingLows,
                supportZones,
                resistanceZones,
                risingSupport,
                decliningResistance,
                maLevels,
                pivots,
                "A swing pivot at candle T requires " + swingLookback + " subsequent closed candles (up to T+" + swingLookback
                        + ") to confirm without look-ahead bias. Recent candles within the last " + swingLookback
                        + " bars cannot yet be confirmed as swing highs or lows.",
                "All detected support and resistance levels are potential price zones based on historical reactions, not guaranteed exact reversal prices. Users may adjust zones manually."
        );
    }

    private List<PriceZone> clusterIntoZones(
            List<SwingPoint> swings,
            List<CandleDto> candles,
            BigDecimal currentPrice,
            BigDecimal tolerancePct,
            String zoneType
    ) {
        if (swings.isEmpty()) return List.of();

        List<SwingPoint> sorted = new ArrayList<>(swings);
        sorted.sort((a, b) -> a.price().compareTo(b.price()));

        List<List<SwingPoint>> clusters = new ArrayList<>();
        BigDecimal toleranceFraction = DecimalUtils.safeDivide(tolerancePct, BigDecimal.valueOf(100), DecimalUtils.INTERMEDIATE_SCALE);

        for (SwingPoint sp : sorted) {
            if (clusters.isEmpty()) {
                List<SwingPoint> c = new ArrayList<>();
                c.add(sp);
                clusters.add(c);
                continue;
            }
            List<SwingPoint> lastCluster = clusters.get(clusters.size() - 1);
            BigDecimal anchor = lastCluster.get(0).price();
            BigDecimal maxDelta = anchor.multiply(toleranceFraction);
            if (sp.price().subtract(anchor).abs().compareTo(maxDelta) <= 0) {
                lastCluster.add(sp);
            } else {
                List<SwingPoint> c = new ArrayList<>();
                c.add(sp);
                clusters.add(c);
            }
        }

        List<PriceZone> zones = new ArrayList<>();
        for (List<SwingPoint> cluster : clusters) {
            BigDecimal minP = cluster.get(0).price();
            BigDecimal maxP = cluster.get(cluster.size() - 1).price();
            BigDecimal mid = minP.add(maxP).divide(BigDecimal.valueOf(2), DecimalUtils.INTERMEDIATE_SCALE, DecimalUtils.ROUNDING);

            // Pad single-point zone slightly by half tolerance so it represents a price zone, not an exact single tick
            BigDecimal pad = mid.multiply(toleranceFraction).divide(BigDecimal.valueOf(2), DecimalUtils.INTERMEDIATE_SCALE, DecimalUtils.ROUNDING);
            BigDecimal lower = DecimalUtils.roundPrice(minP.subtract(pad).max(BigDecimal.ZERO));
            BigDecimal upper = DecimalUtils.roundPrice(maxP.add(pad));
            BigDecimal roundedMid = DecimalUtils.roundPrice(mid);

            // Count candle touches across historical dataset within zone bounds
            int touches = 0;
            String recentReaction = cluster.get(0).pivotTimestamp();
            for (CandleDto c : candles) {
                boolean overlaps = c.low().compareTo(upper) <= 0 && c.high().compareTo(lower) >= 0;
                if (overlaps) {
                    touches++;
                    recentReaction = c.timestamp();
                }
            }

            BigDecimal distPct = DecimalUtils.roundPercent(
                    DecimalUtils.safeDivide(
                            roundedMid.subtract(currentPrice).multiply(BigDecimal.valueOf(100)),
                            currentPrice,
                            DecimalUtils.INTERMEDIATE_SCALE
                    )
            );

            String significance = touches >= 4 ? "HIGH_HISTORICAL_REACTION"
                    : (touches >= 2 ? "MODERATE_HISTORICAL_REACTION" : "EARLY_POTENTIAL_ZONE");

            boolean breakoutCandidate = "POTENTIAL_RESISTANCE".equals(zoneType)
                    && distPct.compareTo(BigDecimal.ZERO) > 0
                    && distPct.compareTo(BigDecimal.valueOf(5)) <= 0;

            zones.add(new PriceZone(
                    zoneType,
                    lower,
                    upper,
                    roundedMid,
                    touches,
                    recentReaction,
                    distPct,
                    significance,
                    breakoutCandidate
            ));
        }

        zones.sort(Comparator.comparing(z -> z.distanceFromCurrentPercent().abs()));
        return zones;
    }

    private TrendlineObservation buildTrendline(List<SwingPoint> swings, int latestIdx, boolean risingSupport) {
        if (swings.size() < 2) return null;

        for (int i = swings.size() - 1; i >= 1; i--) {
            SwingPoint second = swings.get(i);
            SwingPoint first = swings.get(i - 1);
            int dx = second.candleIndex() - first.candleIndex();
            if (dx <= 0) continue;

            int priceCmp = second.price().compareTo(first.price());
            if ((risingSupport && priceCmp > 0) || (!risingSupport && priceCmp < 0)) {
                BigDecimal slope = DecimalUtils.safeDivide(
                        second.price().subtract(first.price()),
                        BigDecimal.valueOf(dx),
                        DecimalUtils.INTERMEDIATE_SCALE
                );
                BigDecimal projected = second.price().add(slope.multiply(BigDecimal.valueOf(latestIdx - second.candleIndex())));
                return new TrendlineObservation(
                        risingSupport ? "POTENTIAL_RISING_SUPPORT_TRENDLINE" : "POTENTIAL_DECLINING_RESISTANCE_TRENDLINE",
                        first.pivotTimestamp(),
                        first.price(),
                        second.pivotTimestamp(),
                        second.price(),
                        DecimalUtils.roundPrice(projected),
                        DecimalUtils.roundPrice(slope),
                        risingSupport
                                ? "Connects two confirmed rising swing lows. Projected value is a potential dynamic support reference."
                                : "Connects two confirmed declining swing highs. Projected value is a potential dynamic resistance reference."
                );
            }
        }
        return null;
    }

    private List<MovingAverageReaction> buildMovingAverageReactions(List<CandleDto> candles, BigDecimal currentPrice, BigDecimal tolerancePct) {
        List<MovingAverageReaction> reactions = new ArrayList<>();
        BigDecimal tolFrac = DecimalUtils.safeDivide(tolerancePct, BigDecimal.valueOf(100), DecimalUtils.INTERMEDIATE_SCALE);

        for (int period : List.of(20, 50)) {
            if (candles.size() < period) continue;
            EMAService.EMAResult ema = emaService.calculate(candles, period);
            int touches = 0;
            for (int i = period - 1; i < candles.size(); i++) {
                BigDecimal emaVal = ema.series().get(i).value();
                if (emaVal == null) continue;
                BigDecimal band = emaVal.multiply(tolFrac);
                CandleDto c = candles.get(i);
                if (c.low().compareTo(emaVal.add(band)) <= 0 && c.high().compareTo(emaVal.subtract(band)) >= 0) {
                    touches++;
                }
            }
            BigDecimal latestEma = ema.latestValue();
            BigDecimal distPct = DecimalUtils.roundPercent(
                    DecimalUtils.safeDivide(
                            latestEma.subtract(currentPrice).multiply(BigDecimal.valueOf(100)),
                            currentPrice,
                            DecimalUtils.INTERMEDIATE_SCALE
                    )
            );
            String role = currentPrice.compareTo(latestEma) >= 0
                    ? "Price is currently above EMA " + period + " (potential dynamic support area)."
                    : "Price is currently below EMA " + period + " (potential dynamic resistance area).";
            reactions.add(new MovingAverageReaction("EMA_" + period, latestEma, touches, distPct, role));
        }
        return reactions;
    }
}
