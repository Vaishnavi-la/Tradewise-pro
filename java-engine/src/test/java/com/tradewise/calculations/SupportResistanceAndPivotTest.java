package com.tradewise.calculations;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.indicators.EMAService;
import com.tradewise.calculations.models.CandleDto;
import com.tradewise.calculations.support.PivotPointService;
import com.tradewise.calculations.support.SupportResistanceService;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class SupportResistanceAndPivotTest {

    private final PivotPointService pivotService = new PivotPointService();
    private final EMAService emaService = new EMAService();
    private final SupportResistanceService srService = new SupportResistanceService(pivotService, emaService);

    @Test
    void pivotPointsMatchTraditionalFormulas() {
        // Prev High = 120, Low = 100, Close = 110 -> Pivot = 110, R1 = 120, S1 = 100, R2 = 130, S2 = 90
        var res = pivotService.calculate(
                new BigDecimal("120"),
                new BigDecimal("100"),
                new BigDecimal("110")
        );
        assertEquals(new BigDecimal("110.0000"), res.pivot());
        assertEquals(new BigDecimal("120.0000"), res.r1());
        assertEquals(new BigDecimal("100.0000"), res.s1());
        assertEquals(new BigDecimal("130.0000"), res.r2());
        assertEquals(new BigDecimal("90.0000"), res.s2());
    }

    @Test
    void pivotPointsRejectInvalidOhlcBoundsAndZeroPrices() {
        assertThrows(CalculationException.class, () ->
                pivotService.calculate(new BigDecimal("100"), new BigDecimal("110"), new BigDecimal("105")));
        assertThrows(CalculationException.class, () ->
                pivotService.calculate(BigDecimal.ZERO, new BigDecimal("10"), new BigDecimal("5")));
    }

    @Test
    void supportResistanceDetectsSwingsWithCausalConfirmationDelayAndTrendlines() {
        // Wave pattern with two higher swing lows (indices 3 and 11) and two swing highs (indices 7 and 15)
        double[] mids = {
                105, 102, 99, 95, 99, 104, 109, 115,
                110, 105, 101, 98, 103, 108, 112, 113,
                108, 104, 102
        };
        List<CandleDto> candles = new ArrayList<>();
        for (int i = 0; i < mids.length; i++) {
            BigDecimal m = BigDecimal.valueOf(mids[i]);
            candles.add(new CandleDto(
                    "T" + i,
                    m,
                    m.add(BigDecimal.ONE),
                    m.subtract(BigDecimal.ONE),
                    m,
                    BigDecimal.valueOf(5000)
            ));
        }

        var res = srService.detect(candles, 2, new BigDecimal("1.0"));
        assertFalse(res.swingHighs().isEmpty());
        assertFalse(res.swingLows().isEmpty());
        assertFalse(res.potentialSupportZones().isEmpty());
        assertFalse(res.potentialResistanceZones().isEmpty());

        // Verify strict causal confirmation: confirmedAtTimestamp is strictly 2 bars after pivot
        var firstLow = res.swingLows().get(0);
        assertEquals("T3", firstLow.pivotTimestamp());
        assertEquals("T5", firstLow.confirmedAtTimestamp());

        // Verify rising support trendline detected between rising lows (94 at T3 and 97 at T11)
        assertNotNull(res.trendlineSupport());
        assertTrue(res.trendlineSupport().slopePerCandle().compareTo(BigDecimal.ZERO) > 0);

        // Verify declining resistance trendline detected between declining highs (116 at T7 and 114 at T15)
        assertNotNull(res.trendlineResistance());
        assertTrue(res.trendlineResistance().slopePerCandle().compareTo(BigDecimal.ZERO) < 0);
    }
}
