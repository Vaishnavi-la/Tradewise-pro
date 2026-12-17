package com.tradewise.calculations.indicators;

import com.tradewise.calculations.models.CandleDto;
import com.tradewise.calculations.utils.CandleValidator;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Simple Moving Average (SMA): SMA(n) = Sum of last n closing prices / n.
 */
@Service
public class SMAService {

    public record SeriesPoint(String timestamp, BigDecimal value) {}

    public record SMAResult(
            int period,
            BigDecimal latestValue,
            List<SeriesPoint> series,
            String formula,
            String explanation
    ) {}

    public SMAResult calculate(List<CandleDto> candles, int period) {
        CandleValidator.validatePeriod(period, 1, "SMA period");
        CandleValidator.validateCandles(candles, period, "SMA(" + period + ")");

        List<BigDecimal> rawValues = calculateRawSeries(
                candles.stream().map(c -> c.close()).toList(),
                period
        );

        List<SeriesPoint> series = new ArrayList<>(candles.size());
        for (int i = 0; i < candles.size(); i++) {
            BigDecimal val = rawValues.get(i);
            series.add(new SeriesPoint(candles.get(i).timestamp(), DecimalUtils.roundPrice(val)));
        }

        BigDecimal latest = series.get(series.size() - 1).value();

        return new SMAResult(
                period,
                latest,
                series,
                "SMA(" + period + ") = Sum of the last " + period + " closing prices / " + period,
                "Equal-weighted rolling average of the last " + period
                        + " closing prices. Smoother than EMA and commonly watched for medium-to-long-term trend context."
        );
    }

    /**
     * Reusable high-precision SMA series over arbitrary numeric values (used by EMA seed, Bollinger, Stochastic).
     */
    public List<BigDecimal> calculateRawSeries(List<BigDecimal> values, int period) {
        List<BigDecimal> result = new ArrayList<>(values.size());
        BigDecimal windowSum = BigDecimal.ZERO;
        BigDecimal divisor = BigDecimal.valueOf(period);

        for (int i = 0; i < values.size(); i++) {
            windowSum = windowSum.add(values.get(i));
            if (i >= period) {
                windowSum = windowSum.subtract(values.get(i - period));
            }
            if (i < period - 1) {
                result.add(null);
            } else {
                result.add(DecimalUtils.safeDivide(windowSum, divisor, DecimalUtils.INTERMEDIATE_SCALE));
            }
        }
        return result;
    }
}
