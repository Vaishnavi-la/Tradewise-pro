package com.tradewise.calculations.utils;

import com.tradewise.calculations.exceptions.CalculationException;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;

/**
 * Shared decimal precision and safe division helpers for all TradeWise Pro calculation modules.
 */
public final class DecimalUtils {

    public static final int PRICE_SCALE = 4;
    public static final int PERCENT_SCALE = 4;
    public static final int RATIO_SCALE = 4;
    public static final int INTERMEDIATE_SCALE = 10;
    public static final RoundingMode ROUNDING = RoundingMode.HALF_UP;
    public static final MathContext MATH_CONTEXT = new MathContext(16, ROUNDING);

    private DecimalUtils() {
    }

    public static BigDecimal roundPrice(BigDecimal value) {
        if (value == null) {
            return null;
        }
        return value.setScale(PRICE_SCALE, ROUNDING);
    }

    public static BigDecimal roundPercent(BigDecimal value) {
        if (value == null) {
            return null;
        }
        return value.setScale(PERCENT_SCALE, ROUNDING);
    }

    public static BigDecimal roundRatio(BigDecimal value) {
        if (value == null) {
            return null;
        }
        return value.setScale(RATIO_SCALE, ROUNDING);
    }

    public static BigDecimal safeDivide(BigDecimal numerator, BigDecimal denominator, int scale) {
        if (numerator == null || denominator == null) {
            throw new CalculationException("NULL_OPERAND", "Numerator and denominator must not be null");
        }
        if (denominator.compareTo(BigDecimal.ZERO) == 0) {
            throw new CalculationException("DIVISION_BY_ZERO", "Cannot divide by zero");
        }
        return numerator.divide(denominator, scale, ROUNDING);
    }
}
