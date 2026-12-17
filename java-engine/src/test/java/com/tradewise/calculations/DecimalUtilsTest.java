package com.tradewise.calculations;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.models.CandleDto;
import com.tradewise.calculations.utils.DecimalUtils;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

class DecimalUtilsTest {

    @Test
    void roundPriceUsesHalfUpWithScaleFour() {
        assertEquals(new BigDecimal("123.4568"), DecimalUtils.roundPrice(new BigDecimal("123.45675")));
        assertNull(DecimalUtils.roundPrice(null));
    }

    @Test
    void safeDivideComputesAccurateQuotient() {
        BigDecimal result = DecimalUtils.safeDivide(new BigDecimal("100"), new BigDecimal("3"), 4);
        assertEquals(new BigDecimal("33.3333"), result);
    }

    @Test
    void safeDivideRejectsZeroDenominator() {
        CalculationException ex = assertThrows(
                CalculationException.class,
                () -> DecimalUtils.safeDivide(BigDecimal.TEN, BigDecimal.ZERO, 4)
        );
        assertEquals("DIVISION_BY_ZERO", ex.getErrorCode());
    }

    @Test
    void candleDtoValidatesOhlcPriceConsistency() {
        CandleDto valid = new CandleDto(
                "2026-12-01T00:00:00Z",
                new BigDecimal("100"),
                new BigDecimal("110"),
                new BigDecimal("95"),
                new BigDecimal("105"),
                new BigDecimal("50000")
        );
        assertTrue(valid.isPriceRangeValid());

        CandleDto invalidHigh = new CandleDto(
                "2026-12-01T00:00:00Z",
                new BigDecimal("100"),
                new BigDecimal("90"),
                new BigDecimal("95"),
                new BigDecimal("105"),
                new BigDecimal("50000")
        );
        assertFalse(invalidHigh.isPriceRangeValid());
    }
}
