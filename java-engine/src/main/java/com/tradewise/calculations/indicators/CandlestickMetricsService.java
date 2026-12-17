package com.tradewise.calculations.indicators;

import com.tradewise.calculations.models.CandleDto;
import com.tradewise.calculations.utils.CandleValidator;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Computes candlestick geometry (Range, Body, Upper Wick, Lower Wick, Direction) for OHLCV candles.
 */
@Service
public class CandlestickMetricsService {

    public record CandleMetric(
            String timestamp,
            BigDecimal open,
            BigDecimal high,
            BigDecimal low,
            BigDecimal close,
            BigDecimal volume,
            BigDecimal range,
            BigDecimal body,
            BigDecimal upperWick,
            BigDecimal lowerWick,
            BigDecimal bodyToRangePercent,
            String sentiment
    ) {}

    public record CandlestickResponse(
            List<CandleMetric> candles,
            String formula,
            String explanation
    ) {}

    public CandlestickResponse calculate(List<CandleDto> candles) {
        CandleValidator.validateCandles(candles, 1, "Candlestick Metrics");
        List<CandleMetric> results = new ArrayList<>(candles.size());

        for (CandleDto c : candles) {
            BigDecimal range = c.high().subtract(c.low());
            BigDecimal body = c.close().subtract(c.open()).abs();
            BigDecimal maxOC = c.open().max(c.close());
            BigDecimal minOC = c.open().min(c.close());
            BigDecimal upperWick = c.high().subtract(maxOC);
            BigDecimal lowerWick = minOC.subtract(c.low());
            BigDecimal bodyPct = range.compareTo(BigDecimal.ZERO) == 0
                    ? BigDecimal.ZERO.setScale(DecimalUtils.PERCENT_SCALE, DecimalUtils.ROUNDING)
                    : DecimalUtils.roundPercent(
                            DecimalUtils.safeDivide(body.multiply(BigDecimal.valueOf(100)), range, DecimalUtils.INTERMEDIATE_SCALE));

            int cmp = c.close().compareTo(c.open());
            String sentiment = cmp > 0 ? "BULLISH" : (cmp < 0 ? "BEARISH" : "DOJI_NEUTRAL");

            results.add(new CandleMetric(
                    c.timestamp(),
                    DecimalUtils.roundPrice(c.open()),
                    DecimalUtils.roundPrice(c.high()),
                    DecimalUtils.roundPrice(c.low()),
                    DecimalUtils.roundPrice(c.close()),
                    c.volume(),
                    DecimalUtils.roundPrice(range),
                    DecimalUtils.roundPrice(body),
                    DecimalUtils.roundPrice(upperWick),
                    DecimalUtils.roundPrice(lowerWick),
                    bodyPct,
                    sentiment
            ));
        }

        return new CandlestickResponse(
                results,
                "Range = High - Low; Body = |Close - Open|; Upper Wick = High - max(Open, Close); Lower Wick = min(Open, Close) - Low",
                "Measures price spread, directional body size, and wick rejection within each candle period."
        );
    }
}
