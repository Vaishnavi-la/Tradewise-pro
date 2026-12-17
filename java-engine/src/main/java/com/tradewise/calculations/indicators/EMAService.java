package com.tradewise.calculations.indicators;

import com.tradewise.calculations.models.CandleDto;
import com.tradewise.calculations.utils.CandleValidator;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Exponential Moving Average (EMA) seeded with initial SMA(n).
 * Alpha = 2 / (n + 1); EMA(t) = (Close(t) * Alpha) + (EMA(t-1) * (1 - Alpha)).
 */
@Service
public class EMAService {

    public record SeriesPoint(String timestamp, BigDecimal value) {}

    public record EMAResult(
            int period,
            BigDecimal alpha,
            BigDecimal latestValue,
            List<SeriesPoint> series,
            String formula,
            String explanation
    ) {}

    public record AlignmentObservation(
            String status,
            BigDecimal latestClose,
            BigDecimal ema20,
            BigDecimal ema50,
            String explanation,
            String disclaimer
    ) {}

    public record MultiEMAResult(
            Map<Integer, EMAResult> periods,
            AlignmentObservation alignment
    ) {}

    public EMAResult calculate(List<CandleDto> candles, int period) {
        CandleValidator.validatePeriod(period, 1, "EMA period");
        CandleValidator.validateCandles(candles, period, "EMA(" + period + ")");

        BigDecimal alpha = DecimalUtils.safeDivide(
                BigDecimal.valueOf(2),
                BigDecimal.valueOf(period + 1L),
                DecimalUtils.INTERMEDIATE_SCALE
        );

        List<BigDecimal> raw = calculateRawSeries(
                candles.stream().map(c -> c.close()).toList(),
                period
        );

        List<SeriesPoint> series = new ArrayList<>(candles.size());
        for (int i = 0; i < candles.size(); i++) {
            series.add(new SeriesPoint(candles.get(i).timestamp(), DecimalUtils.roundPrice(raw.get(i))));
        }

        BigDecimal latest = series.get(series.size() - 1).value();

        return new EMAResult(
                period,
                DecimalUtils.roundRatio(alpha),
                latest,
                series,
                "Alpha = 2 / (" + period + " + 1); EMA(today) = Close(today) × Alpha + EMA(prev) × (1 - Alpha), seeded with SMA(" + period + ")",
                "Weights recent closing prices more heavily than SMA(" + period
                        + "), reacting faster to recent price shifts. Moving averages are lagging descriptive tools, not guaranteed signals."
        );
    }

    public MultiEMAResult calculateMultiple(List<CandleDto> candles, List<Integer> periods) {
        List<Integer> targetPeriods = (periods == null || periods.isEmpty())
                ? List.of(9, 20, 50, 100, 200)
                : periods;

        Map<Integer, EMAResult> results = new LinkedHashMap<>();
        for (Integer p : targetPeriods) {
            if (p != null && p >= 1 && candles != null && candles.size() >= p) {
                results.put(p, calculate(candles, p));
            }
        }

        AlignmentObservation alignment = evaluateAlignment(candles, results.get(20), results.get(50));
        return new MultiEMAResult(results, alignment);
    }

    public AlignmentObservation evaluateAlignment(List<CandleDto> candles, EMAResult ema20Res, EMAResult ema50Res) {
        String disclaimer = "EMA alignment is a technical observation of historical price structure, never a guaranteed buy or sell signal.";
        if (candles == null || candles.isEmpty() || ema20Res == null || ema50Res == null) {
            return new AlignmentObservation(
                    "INSUFFICIENT_DATA",
                    candles == null || candles.isEmpty() ? null : DecimalUtils.roundPrice(candles.get(candles.size() - 1).close()),
                    ema20Res == null ? null : ema20Res.latestValue(),
                    ema50Res == null ? null : ema50Res.latestValue(),
                    "At least 50 valid candles are required to compare price against both EMA 20 and EMA 50.",
                    disclaimer
            );
        }

        BigDecimal close = DecimalUtils.roundPrice(candles.get(candles.size() - 1).close());
        BigDecimal e20 = ema20Res.latestValue();
        BigDecimal e50 = ema50Res.latestValue();

        boolean priceAbove20 = close.compareTo(e20) > 0;
        boolean priceAbove50 = close.compareTo(e50) > 0;
        boolean e20Above50 = e20.compareTo(e50) > 0;

        boolean priceBelow20 = close.compareTo(e20) < 0;
        boolean priceBelow50 = close.compareTo(e50) < 0;
        boolean e20Below50 = e20.compareTo(e50) < 0;

        if (priceAbove20 && priceAbove50 && e20Above50) {
            return new AlignmentObservation(
                    "BULLISH_ALIGNMENT",
                    close, e20, e50,
                    "Latest close is above both EMA 20 and EMA 50, and EMA 20 is above EMA 50 (positive technical observation).",
                    disclaimer
            );
        }
        if (priceBelow20 && priceBelow50 && e20Below50) {
            return new AlignmentObservation(
                    "BEARISH_ALIGNMENT",
                    close, e20, e50,
                    "Latest close is below both EMA 20 and EMA 50, and EMA 20 is below EMA 50 (negative technical observation).",
                    disclaimer
            );
        }
        return new AlignmentObservation(
                "NEUTRAL_MIXED",
                close, e20, e50,
                "Price, EMA 20, and EMA 50 are not uniformly stacked in one direction (mixed observation).",
                disclaimer
        );
    }

    /**
     * Reusable high-precision EMA series seeded with SMA(period).
     */
    public List<BigDecimal> calculateRawSeries(List<BigDecimal> values, int period) {
        List<BigDecimal> result = new ArrayList<>(values.size());
        if (values.size() < period) {
            for (int i = 0; i < values.size(); i++) {
                result.add(null);
            }
            return result;
        }

        BigDecimal alpha = DecimalUtils.safeDivide(
                BigDecimal.valueOf(2),
                BigDecimal.valueOf(period + 1L),
                DecimalUtils.INTERMEDIATE_SCALE
        );
        BigDecimal oneMinusAlpha = BigDecimal.ONE.subtract(alpha);

        BigDecimal seedSum = BigDecimal.ZERO;
        for (int i = 0; i < period; i++) {
            seedSum = seedSum.add(values.get(i));
            if (i < period - 1) {
                result.add(null);
            }
        }

        BigDecimal prevEma = DecimalUtils.safeDivide(seedSum, BigDecimal.valueOf(period), DecimalUtils.INTERMEDIATE_SCALE);
        result.add(prevEma);

        for (int i = period; i < values.size(); i++) {
            BigDecimal current = values.get(i).multiply(alpha)
                    .add(prevEma.multiply(oneMinusAlpha))
                    .setScale(DecimalUtils.INTERMEDIATE_SCALE, DecimalUtils.ROUNDING);
            result.add(current);
            prevEma = current;
        }
        return result;
    }
}
