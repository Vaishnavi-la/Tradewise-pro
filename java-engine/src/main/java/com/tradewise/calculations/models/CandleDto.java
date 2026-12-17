package com.tradewise.calculations.models;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

/**
 * Validated OHLCV candle DTO shared across indicator, support/resistance, and volume engines.
 */
public record CandleDto(
        @NotBlank(message = "Candle timestamp is required")
        String timestamp,

        @NotNull(message = "Open price is required")
        @DecimalMin(value = "0.0", inclusive = false, message = "Open price must be greater than zero")
        BigDecimal open,

        @NotNull(message = "High price is required")
        @DecimalMin(value = "0.0", inclusive = false, message = "High price must be greater than zero")
        BigDecimal high,

        @NotNull(message = "Low price is required")
        @DecimalMin(value = "0.0", inclusive = false, message = "Low price must be greater than zero")
        BigDecimal low,

        @NotNull(message = "Close price is required")
        @DecimalMin(value = "0.0", inclusive = false, message = "Close price must be greater than zero")
        BigDecimal close,

        @NotNull(message = "Volume is required")
        @DecimalMin(value = "0.0", inclusive = true, message = "Volume cannot be negative")
        BigDecimal volume
) {
    public boolean isPriceRangeValid() {
        if (open == null || high == null || low == null || close == null) {
            return false;
        }
        return high.compareTo(low) >= 0
                && high.compareTo(open) >= 0
                && high.compareTo(close) >= 0
                && low.compareTo(open) <= 0
                && low.compareTo(close) <= 0;
    }
}
