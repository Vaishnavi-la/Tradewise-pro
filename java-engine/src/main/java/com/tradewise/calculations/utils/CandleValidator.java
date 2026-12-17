package com.tradewise.calculations.utils;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.exceptions.InsufficientDataException;
import com.tradewise.calculations.models.CandleDto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Validates OHLCV candle arrays before mathematical indicator execution.
 */
public final class CandleValidator {

    private CandleValidator() {
    }

    public static void validateCandles(List<CandleDto> candles, int minimumRequired, String indicatorName) {
        if (candles == null || candles.isEmpty()) {
            throw new InsufficientDataException(
                    indicatorName + " requires at least " + minimumRequired + " valid candles, but received 0.");
        }
        for (int i = 0; i < candles.size(); i++) {
            CandleDto c = candles.get(i);
            if (c == null) {
                throw new CalculationException("INVALID_CANDLE", "Candle at index " + i + " is null.");
            }
            if (c.open() == null || c.high() == null || c.low() == null || c.close() == null || c.volume() == null) {
                throw new CalculationException("INVALID_CANDLE", "Candle at index " + i + " contains null OHLCV fields.");
            }
            if (c.open().compareTo(BigDecimal.ZERO) <= 0
                    || c.high().compareTo(BigDecimal.ZERO) <= 0
                    || c.low().compareTo(BigDecimal.ZERO) <= 0
                    || c.close().compareTo(BigDecimal.ZERO) <= 0) {
                throw new CalculationException("INVALID_CANDLE", "Candle at index " + i + " has non-positive price.");
            }
            if (c.volume().compareTo(BigDecimal.ZERO) < 0) {
                throw new CalculationException("INVALID_CANDLE", "Candle at index " + i + " has negative volume.");
            }
            if (!c.isPriceRangeValid()) {
                throw new CalculationException(
                        "INVALID_CANDLE",
                        "Candle at index " + i + " violates OHLC bounds (High must be >= Open, Close, Low and Low <= Open, Close).");
            }
        }
        if (candles.size() < minimumRequired) {
            throw new InsufficientDataException(
                    indicatorName + " requires at least " + minimumRequired + " candles, but only " + candles.size() + " provided.");
        }
    }

    public static void validatePeriod(int period, int minAllowed, String parameterName) {
        if (period < minAllowed) {
            throw new CalculationException(
                    "INVALID_PERIOD",
                    parameterName + " must be at least " + minAllowed + ", got " + period + ".");
        }
    }
}
