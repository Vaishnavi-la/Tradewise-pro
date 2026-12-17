package com.tradewise.calculations.indicators;

import com.tradewise.calculations.models.CandleDto;
import com.tradewise.calculations.utils.CandleValidator;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Average True Range (ATR) using Wilder's smoothing, plus ATR% volatility measure.
 */
@Service
public class ATRService {

    public record ATRPoint(String timestamp, BigDecimal trueRange, BigDecimal atr, BigDecimal atrPercent) {}

    public record ATRResult(
            int period,
            BigDecimal latestAtr,
            BigDecimal latestAtrPercent,
            String volatilityObservation,
            List<ATRPoint> series,
            String formula,
            String explanation
    ) {}

    public ATRResult calculate(List<CandleDto> candles, int period) {
        CandleValidator.validatePeriod(period, 1, "ATR period");
        CandleValidator.validateCandles(candles, period + 1, "ATR(" + period + ")");

        int n = candles.size();
        List<BigDecimal> trList = new ArrayList<>(n);
        trList.add(candles.get(0).high().subtract(candles.get(0).low()));

        for (int i = 1; i < n; i++) {
            CandleDto curr = candles.get(i);
            CandleDto prev = candles.get(i - 1);
            BigDecimal hl = curr.high().subtract(curr.low());
            BigDecimal hpc = curr.high().subtract(prev.close()).abs();
            BigDecimal lpc = curr.low().subtract(prev.close()).abs();
            trList.add(hl.max(hpc).max(lpc));
        }

        BigDecimal initialSum = BigDecimal.ZERO;
        for (int i = 1; i <= period; i++) {
            initialSum = initialSum.add(trList.get(i));
        }
        BigDecimal periodDec = BigDecimal.valueOf(period);
        BigDecimal periodMinusOne = BigDecimal.valueOf(period - 1L);
        BigDecimal currentAtr = DecimalUtils.safeDivide(initialSum, periodDec, DecimalUtils.INTERMEDIATE_SCALE);

        List<ATRPoint> series = new ArrayList<>(n);
        for (int i = 0; i < period; i++) {
            series.add(new ATRPoint(candles.get(i).timestamp(), DecimalUtils.roundPrice(trList.get(i)), null, null));
        }

        series.add(buildPoint(candles.get(period), trList.get(period), currentAtr));

        for (int i = period + 1; i < n; i++) {
            currentAtr = DecimalUtils.safeDivide(
                    currentAtr.multiply(periodMinusOne).add(trList.get(i)),
                    periodDec,
                    DecimalUtils.INTERMEDIATE_SCALE
            );
            series.add(buildPoint(candles.get(i), trList.get(i), currentAtr));
        }

        ATRPoint last = series.get(series.size() - 1);
        String obs = classifyVolatility(last.atrPercent());

        return new ATRResult(
                period,
                last.atr(),
                last.atrPercent(),
                obs,
                series,
                "TR = max(H - L, |H - PrevClose|, |L - PrevClose|); ATR = Wilder smoothed average of TR(" + period + "); ATR% = (ATR / Close) × 100",
                "Measures average price range including overnight gaps. Useful for sizing volatility-aware stop distances, not for predicting price direction."
        );
    }

    private ATRPoint buildPoint(CandleDto candle, BigDecimal tr, BigDecimal atr) {
        BigDecimal atrPct = DecimalUtils.safeDivide(
                atr.multiply(BigDecimal.valueOf(100)),
                candle.close(),
                DecimalUtils.INTERMEDIATE_SCALE
        );
        return new ATRPoint(
                candle.timestamp(),
                DecimalUtils.roundPrice(tr),
                DecimalUtils.roundPrice(atr),
                DecimalUtils.roundPercent(atrPct)
        );
    }

    private String classifyVolatility(BigDecimal atrPct) {
        if (atrPct == null) return "INSUFFICIENT_DATA";
        if (atrPct.compareTo(BigDecimal.valueOf(1.5)) < 0) {
            return "LOW_VOLATILITY (ATR% below 1.5%)";
        }
        if (atrPct.compareTo(BigDecimal.valueOf(3.5)) <= 0) {
            return "MODERATE_VOLATILITY (ATR% between 1.5% and 3.5%)";
        }
        return "ELEVATED_VOLATILITY (ATR% above 3.5% — wider stop distances and gap risk)";
    }
}
