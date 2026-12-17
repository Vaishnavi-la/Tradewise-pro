package com.tradewise.calculations.support;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

/**
 * Traditional Floor Pivot Points:
 * Pivot = (H + L + C) / 3
 * R1 = (2 * Pivot) - L,  S1 = (2 * Pivot) - H
 * R2 = Pivot + (H - L),  S2 = Pivot - (H - L)
 */
@Service
public class PivotPointService {

    public record PivotPointResult(
            BigDecimal previousHigh,
            BigDecimal previousLow,
            BigDecimal previousClose,
            BigDecimal pivot,
            BigDecimal r1,
            BigDecimal s1,
            BigDecimal r2,
            BigDecimal s2,
            String formula,
            String explanation
    ) {}

    public PivotPointResult calculate(BigDecimal prevHigh, BigDecimal prevLow, BigDecimal prevClose) {
        if (prevHigh == null || prevLow == null || prevClose == null) {
            throw new CalculationException("NULL_INPUT", "Previous high, low, and close prices are required.");
        }
        if (prevHigh.compareTo(BigDecimal.ZERO) <= 0
                || prevLow.compareTo(BigDecimal.ZERO) <= 0
                || prevClose.compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_PRICE", "Previous high, low, and close must be greater than zero.");
        }
        if (prevHigh.compareTo(prevLow) < 0 || prevClose.compareTo(prevHigh) > 0 || prevClose.compareTo(prevLow) < 0) {
            throw new CalculationException("INVALID_OHLC_BOUNDS", "Previous close must lie between previous low and previous high.");
        }

        BigDecimal pivot = DecimalUtils.safeDivide(
                prevHigh.add(prevLow).add(prevClose),
                BigDecimal.valueOf(3),
                DecimalUtils.INTERMEDIATE_SCALE
        );
        BigDecimal twoPivot = pivot.multiply(BigDecimal.valueOf(2));
        BigDecimal range = prevHigh.subtract(prevLow);

        BigDecimal r1 = twoPivot.subtract(prevLow);
        BigDecimal s1 = twoPivot.subtract(prevHigh);
        BigDecimal r2 = pivot.add(range);
        BigDecimal s2 = pivot.subtract(range);

        return new PivotPointResult(
                DecimalUtils.roundPrice(prevHigh),
                DecimalUtils.roundPrice(prevLow),
                DecimalUtils.roundPrice(prevClose),
                DecimalUtils.roundPrice(pivot),
                DecimalUtils.roundPrice(r1),
                DecimalUtils.roundPrice(s1),
                DecimalUtils.roundPrice(r2),
                DecimalUtils.roundPrice(s2),
                "Pivot = (PrevH + PrevL + PrevC) / 3; R1 = 2P - PrevL; S1 = 2P - PrevH; R2 = P + (PrevH - PrevL); S2 = P - (PrevH - PrevL)",
                "Traditional pivot levels project potential intraday or swing reference areas from the prior completed session. Treat them as approximate zones, not exact reversal guarantees."
        );
    }
}
