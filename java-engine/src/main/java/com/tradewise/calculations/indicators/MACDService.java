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
 * Moving Average Convergence Divergence (MACD):
 * MACD Line = EMA(fast) - EMA(slow); Signal Line = EMA(signal) of MACD; Histogram = MACD - Signal.
 */
@Service
public class MACDService {

    private final EMAService emaService;

    public MACDService(EMAService emaService) {
        this.emaService = emaService;
    }

    public record MACDPoint(
            String timestamp,
            BigDecimal macdLine,
            BigDecimal signalLine,
            BigDecimal histogram
    ) {}

    public record MACDResult(
            int fastPeriod,
            int slowPeriod,
            int signalPeriod,
            BigDecimal latestMacd,
            BigDecimal latestSignal,
            BigDecimal latestHistogram,
            String crossoverObservation,
            List<MACDPoint> series,
            String formula,
            String explanation
    ) {}

    public MACDResult calculate(List<CandleDto> candles, int fastPeriod, int slowPeriod, int signalPeriod) {
        CandleValidator.validatePeriod(fastPeriod, 1, "MACD fastPeriod");
        CandleValidator.validatePeriod(slowPeriod, 2, "MACD slowPeriod");
        CandleValidator.validatePeriod(signalPeriod, 1, "MACD signalPeriod");
        if (fastPeriod >= slowPeriod) {
            throw new CalculationException("INVALID_PERIOD", "MACD fastPeriod must be smaller than slowPeriod.");
        }

        int minCandles = slowPeriod + signalPeriod - 1;
        CandleValidator.validateCandles(candles, minCandles, "MACD(" + fastPeriod + "," + slowPeriod + "," + signalPeriod + ")");

        List<BigDecimal> closes = candles.stream().map(c -> c.close()).toList();
        List<BigDecimal> fastEma = emaService.calculateRawSeries(closes, fastPeriod);
        List<BigDecimal> slowEma = emaService.calculateRawSeries(closes, slowPeriod);

        List<BigDecimal> validMacdValues = new ArrayList<>();
        List<BigDecimal> macdAligned = new ArrayList<>(candles.size());
        for (int i = 0; i < candles.size(); i++) {
            if (fastEma.get(i) != null && slowEma.get(i) != null) {
                BigDecimal macdVal = fastEma.get(i).subtract(slowEma.get(i));
                macdAligned.add(macdVal);
                validMacdValues.add(macdVal);
            } else {
                macdAligned.add(null);
            }
        }

        List<BigDecimal> signalRaw = emaService.calculateRawSeries(validMacdValues, signalPeriod);

        List<MACDPoint> series = new ArrayList<>(candles.size());
        int validIdx = 0;
        for (int i = 0; i < candles.size(); i++) {
            BigDecimal macdVal = macdAligned.get(i);
            if (macdVal == null) {
                series.add(new MACDPoint(candles.get(i).timestamp(), null, null, null));
            } else {
                BigDecimal sigVal = signalRaw.get(validIdx++);
                BigDecimal histVal = sigVal == null ? null : macdVal.subtract(sigVal);
                series.add(new MACDPoint(
                        candles.get(i).timestamp(),
                        DecimalUtils.roundPrice(macdVal),
                        DecimalUtils.roundPrice(sigVal),
                        DecimalUtils.roundPrice(histVal)
                ));
            }
        }

        MACDPoint last = series.get(series.size() - 1);
        MACDPoint prev = series.size() >= 2 ? series.get(series.size() - 2) : null;
        String crossover = observeCrossover(prev, last);

        return new MACDResult(
                fastPeriod,
                slowPeriod,
                signalPeriod,
                last.macdLine(),
                last.signalLine(),
                last.histogram(),
                crossover,
                series,
                "MACD = EMA(" + fastPeriod + ") - EMA(" + slowPeriod + "); Signal = EMA(" + signalPeriod + ") of MACD; Histogram = MACD - Signal",
                "Tracks momentum convergence and divergence between faster and slower EMAs. Crossovers describe momentum shifts and are not guaranteed trading signals."
        );
    }

    private String observeCrossover(MACDPoint prev, MACDPoint last) {
        if (prev == null || prev.histogram() == null || last.histogram() == null) {
            return "NEUTRAL_NO_CROSSOVER";
        }
        if (prev.histogram().compareTo(BigDecimal.ZERO) <= 0 && last.histogram().compareTo(BigDecimal.ZERO) > 0) {
            return "BULLISH_CROSSOVER (MACD crossed above Signal line)";
        }
        if (prev.histogram().compareTo(BigDecimal.ZERO) >= 0 && last.histogram().compareTo(BigDecimal.ZERO) < 0) {
            return "BEARISH_CROSSOVER (MACD crossed below Signal line)";
        }
        if (last.histogram().compareTo(BigDecimal.ZERO) > 0) {
            return "POSITIVE_HISTOGRAM (MACD above Signal line)";
        }
        if (last.histogram().compareTo(BigDecimal.ZERO) < 0) {
            return "NEGATIVE_HISTOGRAM (MACD below Signal line)";
        }
        return "NEUTRAL_AT_SIGNAL";
    }
}
