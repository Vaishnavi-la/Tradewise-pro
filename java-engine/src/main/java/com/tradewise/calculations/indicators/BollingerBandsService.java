package com.tradewise.calculations.indicators;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.models.CandleDto;
import com.tradewise.calculations.utils.CandleValidator;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Bollinger Bands: Middle = SMA(n), Upper = Middle + k*sigma, Lower = Middle - k*sigma, Bandwidth = (Upper - Lower) / Middle * 100.
 */
@Service
public class BollingerBandsService {

    private final SMAService smaService;

    public BollingerBandsService(SMAService smaService) {
        this.smaService = smaService;
    }

    public record BandPoint(
            String timestamp,
            BigDecimal middleBand,
            BigDecimal upperBand,
            BigDecimal lowerBand,
            BigDecimal bandwidthPercent
    ) {}

    public record BollingerResult(
            int period,
            BigDecimal stdDevMultiplier,
            BandPoint latest,
            List<BandPoint> series,
            String formula,
            String explanation
    ) {}

    public BollingerResult calculate(List<CandleDto> candles, int period, BigDecimal multiplier) {
        CandleValidator.validatePeriod(period, 2, "Bollinger period");
        CandleValidator.validateCandles(candles, period, "Bollinger Bands(" + period + ")");

        BigDecimal k = multiplier == null ? BigDecimal.valueOf(2) : multiplier;
        if (k.compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_MULTIPLIER", "Standard deviation multiplier must be positive.");
        }

        List<BigDecimal> closes = candles.stream().map(c -> c.close()).toList();
        List<BigDecimal> middleRaw = smaService.calculateRawSeries(closes, period);

        List<BandPoint> series = new ArrayList<>(candles.size());
        for (int i = 0; i < candles.size(); i++) {
            BigDecimal mid = middleRaw.get(i);
            if (mid == null) {
                series.add(new BandPoint(candles.get(i).timestamp(), null, null, null, null));
                continue;
            }

            BigDecimal varianceSum = BigDecimal.ZERO;
            for (int j = i - period + 1; j <= i; j++) {
                BigDecimal diff = closes.get(j).subtract(mid);
                varianceSum = varianceSum.add(diff.multiply(diff));
            }
            BigDecimal variance = DecimalUtils.safeDivide(
                    varianceSum, BigDecimal.valueOf(period), DecimalUtils.INTERMEDIATE_SCALE);
            BigDecimal stdDev = variance.sqrt(DecimalUtils.MATH_CONTEXT);

            BigDecimal offset = stdDev.multiply(k);
            BigDecimal upper = mid.add(offset);
            BigDecimal lower = mid.subtract(offset);
            BigDecimal bandwidthPct = mid.compareTo(BigDecimal.ZERO) == 0
                    ? BigDecimal.ZERO
                    : DecimalUtils.safeDivide(
                            upper.subtract(lower).multiply(BigDecimal.valueOf(100)),
                            mid,
                            DecimalUtils.INTERMEDIATE_SCALE
                    );

            series.add(new BandPoint(
                    candles.get(i).timestamp(),
                    DecimalUtils.roundPrice(mid),
                    DecimalUtils.roundPrice(upper),
                    DecimalUtils.roundPrice(lower),
                    DecimalUtils.roundPercent(bandwidthPct)
            ));
        }

        BandPoint latest = series.get(series.size() - 1);
        return new BollingerResult(
                period,
                DecimalUtils.roundRatio(k),
                latest,
                series,
                "Middle = SMA(" + period + "); Upper/Lower = Middle ± (" + k + " × StdDev); Bandwidth% = ((Upper - Lower) / Middle) × 100",
                "Envelopes price volatility around a moving average. Narrow bandwidth reflects compression; touches of outer bands are not guaranteed reversal signals."
        );
    }
}
