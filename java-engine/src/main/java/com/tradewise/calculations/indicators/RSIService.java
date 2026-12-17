package com.tradewise.calculations.indicators;

import com.tradewise.calculations.models.CandleDto;
import com.tradewise.calculations.utils.CandleValidator;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Relative Strength Index (Wilder's smoothed RSI) with reference zones and basic divergence observation.
 */
@Service
public class RSIService {

    public record SeriesPoint(String timestamp, BigDecimal value) {}

    public record RSIResult(
            int period,
            BigDecimal latestValue,
            BigDecimal overboughtLevel,
            BigDecimal oversoldLevel,
            String referenceZone,
            String divergenceObservation,
            List<SeriesPoint> series,
            String formula,
            String explanation
    ) {}

    public RSIResult calculate(List<CandleDto> candles, int period) {
        return calculate(candles, period, BigDecimal.valueOf(70), BigDecimal.valueOf(30));
    }

    public RSIResult calculate(List<CandleDto> candles, int period, BigDecimal overbought, BigDecimal oversold) {
        CandleValidator.validatePeriod(period, 2, "RSI period");
        CandleValidator.validateCandles(candles, period + 1, "RSI(" + period + ")");

        BigDecimal ob = overbought == null ? BigDecimal.valueOf(70) : overbought;
        BigDecimal os = oversold == null ? BigDecimal.valueOf(30) : oversold;

        int n = candles.size();
        List<BigDecimal> gains = new ArrayList<>(n);
        List<BigDecimal> losses = new ArrayList<>(n);
        gains.add(BigDecimal.ZERO);
        losses.add(BigDecimal.ZERO);

        for (int i = 1; i < n; i++) {
            BigDecimal diff = candles.get(i).close().subtract(candles.get(i - 1).close());
            if (diff.compareTo(BigDecimal.ZERO) > 0) {
                gains.add(diff);
                losses.add(BigDecimal.ZERO);
            } else {
                gains.add(BigDecimal.ZERO);
                losses.add(diff.abs());
            }
        }

        BigDecimal sumGain = BigDecimal.ZERO;
        BigDecimal sumLoss = BigDecimal.ZERO;
        for (int i = 1; i <= period; i++) {
            sumGain = sumGain.add(gains.get(i));
            sumLoss = sumLoss.add(losses.get(i));
        }

        BigDecimal periodDec = BigDecimal.valueOf(period);
        BigDecimal periodMinusOne = BigDecimal.valueOf(period - 1L);
        BigDecimal avgGain = DecimalUtils.safeDivide(sumGain, periodDec, DecimalUtils.INTERMEDIATE_SCALE);
        BigDecimal avgLoss = DecimalUtils.safeDivide(sumLoss, periodDec, DecimalUtils.INTERMEDIATE_SCALE);

        List<SeriesPoint> series = new ArrayList<>(n);
        for (int i = 0; i < period; i++) {
            series.add(new SeriesPoint(candles.get(i).timestamp(), null));
        }

        series.add(new SeriesPoint(candles.get(period).timestamp(), computeRsiFromAverages(avgGain, avgLoss)));

        for (int i = period + 1; i < n; i++) {
            avgGain = DecimalUtils.safeDivide(
                    avgGain.multiply(periodMinusOne).add(gains.get(i)),
                    periodDec,
                    DecimalUtils.INTERMEDIATE_SCALE
            );
            avgLoss = DecimalUtils.safeDivide(
                    avgLoss.multiply(periodMinusOne).add(losses.get(i)),
                    periodDec,
                    DecimalUtils.INTERMEDIATE_SCALE
            );
            series.add(new SeriesPoint(candles.get(i).timestamp(), computeRsiFromAverages(avgGain, avgLoss)));
        }

        BigDecimal latest = series.get(series.size() - 1).value();
        String zone;
        if (latest.compareTo(ob) >= 0) {
            zone = "ABOVE_OVERBOUGHT_REFERENCE";
        } else if (latest.compareTo(os) <= 0) {
            zone = "BELOW_OVERSOLD_REFERENCE";
        } else {
            zone = "NEUTRAL_RANGE";
        }

        String divergence = detectSimpleDivergence(candles, series, period);

        return new RSIResult(
                period,
                latest,
                DecimalUtils.roundPrice(ob),
                DecimalUtils.roundPrice(os),
                zone,
                divergence,
                series,
                "RS = Avg Gain / Avg Loss (Wilder smoothing over " + period + " periods); RSI = 100 - (100 / (1 + RS))",
                "RSI measures recent upward vs. downward price momentum on a 0–100 scale. Overbought/oversold reference thresholds are context cues, not guaranteed reversal or buy/sell signals."
        );
    }

    private BigDecimal computeRsiFromAverages(BigDecimal avgGain, BigDecimal avgLoss) {
        if (avgLoss.compareTo(BigDecimal.ZERO) == 0 && avgGain.compareTo(BigDecimal.ZERO) == 0) {
            return BigDecimal.valueOf(50).setScale(DecimalUtils.PRICE_SCALE, DecimalUtils.ROUNDING);
        }
        if (avgLoss.compareTo(BigDecimal.ZERO) == 0) {
            return BigDecimal.valueOf(100).setScale(DecimalUtils.PRICE_SCALE, DecimalUtils.ROUNDING);
        }
        if (avgGain.compareTo(BigDecimal.ZERO) == 0) {
            return BigDecimal.ZERO.setScale(DecimalUtils.PRICE_SCALE, DecimalUtils.ROUNDING);
        }
        BigDecimal rs = DecimalUtils.safeDivide(avgGain, avgLoss, DecimalUtils.INTERMEDIATE_SCALE);
        BigDecimal denom = BigDecimal.ONE.add(rs);
        BigDecimal rsi = BigDecimal.valueOf(100)
                .subtract(DecimalUtils.safeDivide(BigDecimal.valueOf(100), denom, DecimalUtils.INTERMEDIATE_SCALE));
        return DecimalUtils.roundPrice(rsi);
    }

    private String detectSimpleDivergence(List<CandleDto> candles, List<SeriesPoint> series, int period) {
        int validCount = candles.size() - period;
        if (validCount < 10) {
            return "INSUFFICIENT_DATA_FOR_DIVERGENCE";
        }
        int mid = candles.size() - 6;
        int end = candles.size() - 1;

        BigDecimal prevWindowLow = candles.get(period).low();
        BigDecimal prevWindowLowRsi = series.get(period).value();
        BigDecimal prevWindowHigh = candles.get(period).high();
        BigDecimal prevWindowHighRsi = series.get(period).value();

        for (int i = period; i < mid; i++) {
            if (candles.get(i).low().compareTo(prevWindowLow) < 0) {
                prevWindowLow = candles.get(i).low();
                prevWindowLowRsi = series.get(i).value();
            }
            if (candles.get(i).high().compareTo(prevWindowHigh) > 0) {
                prevWindowHigh = candles.get(i).high();
                prevWindowHighRsi = series.get(i).value();
            }
        }

        BigDecimal recentLow = candles.get(mid).low();
        BigDecimal recentLowRsi = series.get(mid).value();
        BigDecimal recentHigh = candles.get(mid).high();
        BigDecimal recentHighRsi = series.get(mid).value();

        for (int i = mid; i <= end; i++) {
            if (candles.get(i).low().compareTo(recentLow) < 0) {
                recentLow = candles.get(i).low();
                recentLowRsi = series.get(i).value();
            }
            if (candles.get(i).high().compareTo(recentHigh) > 0) {
                recentHigh = candles.get(i).high();
                recentHighRsi = series.get(i).value();
            }
        }

        if (recentLow.compareTo(prevWindowLow) < 0 && recentLowRsi.compareTo(prevWindowLowRsi) > 0) {
            return "POTENTIAL_BULLISH_DIVERGENCE (Price made a lower low while RSI made a higher low)";
        }
        if (recentHigh.compareTo(prevWindowHigh) > 0 && recentHighRsi.compareTo(prevWindowHighRsi) < 0) {
            return "POTENTIAL_BEARISH_DIVERGENCE (Price made a higher high while RSI made a lower high)";
        }
        return "NO_CLEAR_DIVERGENCE";
    }
}
