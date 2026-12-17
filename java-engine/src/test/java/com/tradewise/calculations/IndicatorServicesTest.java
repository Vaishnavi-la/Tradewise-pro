package com.tradewise.calculations;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.exceptions.InsufficientDataException;
import com.tradewise.calculations.indicators.*;
import com.tradewise.calculations.models.CandleDto;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class IndicatorServicesTest {

    private final SMAService smaService = new SMAService();
    private final EMAService emaService = new EMAService();
    private final RSIService rsiService = new RSIService();
    private final MACDService macdService = new MACDService(emaService);
    private final ATRService atrService = new ATRService();
    private final BollingerBandsService bollingerService = new BollingerBandsService(smaService);
    private final VolumeAnalysisService volumeService = new VolumeAnalysisService();
    private final AdditionalIndicatorsService additionalService = new AdditionalIndicatorsService();
    private final CandlestickMetricsService candlestickService = new CandlestickMetricsService();

    private List<CandleDto> buildCandlesFromCloses(double... closes) {
        List<CandleDto> list = new ArrayList<>();
        for (int i = 0; i < closes.length; i++) {
            BigDecimal c = BigDecimal.valueOf(closes[i]);
            BigDecimal o = i == 0 ? c : BigDecimal.valueOf(closes[i - 1]);
            BigDecimal h = c.max(o).add(BigDecimal.valueOf(2));
            BigDecimal l = c.min(o).subtract(BigDecimal.valueOf(2)).max(BigDecimal.ONE);
            list.add(new CandleDto(
                    "2026-11-" + String.format("%02d", (i % 28) + 1) + "T09:15:00Z",
                    o, h, l, c,
                    BigDecimal.valueOf(10000L + (i * 500L))
            ));
        }
        return list;
    }

    @Test
    void candlestickAnatomyMatchesExactFormulas() {
        CandleDto c = new CandleDto(
                "2026-12-01T00:00:00Z",
                new BigDecimal("100"),
                new BigDecimal("115"),
                new BigDecimal("96"),
                new BigDecimal("110"),
                new BigDecimal("25000")
        );
        var res = candlestickService.calculate(List.of(c));
        var m = res.candles().get(0);
        assertEquals(new BigDecimal("19.0000"), m.range());
        assertEquals(new BigDecimal("10.0000"), m.body());
        assertEquals(new BigDecimal("5.0000"), m.upperWick());
        assertEquals(new BigDecimal("4.0000"), m.lowerWick());
        assertEquals("BULLISH", m.sentiment());
    }

    @Test
    void smaCalculatesExactRollingAverageAndRejectsInsufficientCandles() {
        List<CandleDto> candles = buildCandlesFromCloses(10, 20, 30, 40, 50);
        var res = smaService.calculate(candles, 3);
        assertNull(res.series().get(0).value());
        assertNull(res.series().get(1).value());
        assertEquals(new BigDecimal("20.0000"), res.series().get(2).value());
        assertEquals(new BigDecimal("30.0000"), res.series().get(3).value());
        assertEquals(new BigDecimal("40.0000"), res.latestValue());

        assertThrows(InsufficientDataException.class, () -> smaService.calculate(candles, 10));
        assertThrows(CalculationException.class, () -> smaService.calculate(candles, 0));
    }

    @Test
    void emaUsesSmaSeedAndExactAlphaFormula() {
        // Closes: 10, 20, 30, 40 -> Period 3: Alpha = 2/(3+1) = 0.5
        // Seed SMA(3) at index 2 = 20.0
        // EMA at index 3 = 40*0.5 + 20*0.5 = 30.0
        List<CandleDto> candles = buildCandlesFromCloses(10, 20, 30, 40);
        var res = emaService.calculate(candles, 3);
        assertEquals(new BigDecimal("0.5000"), res.alpha());
        assertNull(res.series().get(1).value());
        assertEquals(new BigDecimal("20.0000"), res.series().get(2).value());
        assertEquals(new BigDecimal("30.0000"), res.latestValue());
    }

    @Test
    void emaEvaluatesBullishAndBearishAlignmentOver55Candles() {
        double[] uptrend = new double[55];
        double[] downtrend = new double[55];
        for (int i = 0; i < 55; i++) {
            uptrend[i] = 100 + (i * 2.0);
            downtrend[i] = 300 - (i * 2.0);
        }
        var bull = emaService.calculateMultiple(buildCandlesFromCloses(uptrend), List.of(20, 50));
        assertEquals("BULLISH_ALIGNMENT", bull.alignment().status());

        var bear = emaService.calculateMultiple(buildCandlesFromCloses(downtrend), List.of(20, 50));
        assertEquals("BEARISH_ALIGNMENT", bear.alignment().status());
    }

    @Test
    void rsiHandlesAllGainsAllLossesAndFlatPricesSafely() {
        double[] rising = new double[20];
        double[] falling = new double[20];
        double[] flat = new double[20];
        for (int i = 0; i < 20; i++) {
            rising[i] = 100 + i;
            falling[i] = 200 - i;
            flat[i] = 100;
        }
        assertEquals(new BigDecimal("100.0000"), rsiService.calculate(buildCandlesFromCloses(rising), 14).latestValue());
        assertEquals(new BigDecimal("0.0000"), rsiService.calculate(buildCandlesFromCloses(falling), 14).latestValue());
        assertEquals(new BigDecimal("50.0000"), rsiService.calculate(buildCandlesFromCloses(flat), 14).latestValue());
    }

    @Test
    void macdCalculatesHistogramAndRejectsInvalidPeriods() {
        double[] prices = new double[45];
        for (int i = 0; i < 45; i++) {
            prices[i] = 100 + i * 1.5;
        }
        var res = macdService.calculate(buildCandlesFromCloses(prices), 12, 26, 9);
        assertNotNull(res.latestMacd());
        assertNotNull(res.latestSignal());
        assertEquals(res.latestMacd().subtract(res.latestSignal()), res.latestHistogram());

        assertThrows(CalculationException.class, () -> macdService.calculate(buildCandlesFromCloses(prices), 26, 12, 9));
        assertThrows(InsufficientDataException.class, () -> macdService.calculate(buildCandlesFromCloses(10, 11, 12), 12, 26, 9));
    }

    @Test
    void atrCapturesOvernightGapInTrueRange() {
        List<CandleDto> candles = List.of(
                new CandleDto("2026-12-01", new BigDecimal("100"), new BigDecimal("105"), new BigDecimal("95"), new BigDecimal("100"), BigDecimal.valueOf(1000)),
                // Gap up to 120: H-L = 6, |H - prevClose| = |124 - 100| = 24 -> TR = 24
                new CandleDto("2026-12-02", new BigDecimal("120"), new BigDecimal("124"), new BigDecimal("118"), new BigDecimal("122"), BigDecimal.valueOf(2000)),
                new CandleDto("2026-12-03", new BigDecimal("122"), new BigDecimal("126"), new BigDecimal("120"), new BigDecimal("124"), BigDecimal.valueOf(1500))
        );
        var res = atrService.calculate(candles, 2);
        // TR[1]=24, TR[2]=6 -> initial ATR(2) = (24 + 6)/2 = 15
        assertEquals(new BigDecimal("15.0000"), res.latestAtr());
        assertTrue(res.latestAtrPercent().compareTo(BigDecimal.ZERO) > 0);
    }

    @Test
    void bollingerBandsCalculatesExactBandsAndZeroBandwidthForFlatSeries() {
        List<CandleDto> flat = buildCandlesFromCloses(50, 50, 50, 50, 50);
        var flatRes = bollingerService.calculate(flat, 5, BigDecimal.valueOf(2));
        assertEquals(new BigDecimal("50.0000"), flatRes.latest().middleBand());
        assertEquals(new BigDecimal("50.0000"), flatRes.latest().upperBand());
        assertEquals(new BigDecimal("50.0000"), flatRes.latest().lowerBand());
        assertEquals(new BigDecimal("0.0000"), flatRes.latest().bandwidthPercent());

        // Closes: 10, 20, 30 -> Mean=20, Variance=((100+0+100)/3)=66.6666..., StdDev=8.1649658...
        var varied = bollingerService.calculate(buildCandlesFromCloses(10, 20, 30), 3, BigDecimal.valueOf(2));
        assertEquals(new BigDecimal("20.0000"), varied.latest().middleBand());
        assertEquals(new BigDecimal("36.3299"), varied.latest().upperBand());
        assertEquals(new BigDecimal("3.6701"), varied.latest().lowerBand());
    }

    @Test
    void volumeAnalysisDetectsSpikesAndHandlesZeroPreviousVolume() {
        List<CandleDto> candles = List.of(
                new CandleDto("t1", new BigDecimal("100"), new BigDecimal("102"), new BigDecimal("99"), new BigDecimal("101"), new BigDecimal("1000")),
                new CandleDto("t2", new BigDecimal("101"), new BigDecimal("103"), new BigDecimal("100"), new BigDecimal("102"), BigDecimal.ZERO),
                new CandleDto("t3", new BigDecimal("102"), new BigDecimal("106"), new BigDecimal("101"), new BigDecimal("105"), new BigDecimal("2000"))
        );
        var res = volumeService.analyze(candles, 3, new BigDecimal("1.5"), true);
        // Avg volume = (1000+0+2000)/3 = 1000, Relative = 2000/1000 = 2.0 -> spike true
        assertEquals(new BigDecimal("1000.0000"), res.averageVolume());
        assertEquals(new BigDecimal("2.0000"), res.relativeVolume());
        assertNull(res.volumeChangePercent()); // safely null when previous volume == 0
        assertTrue(res.volumeSpike());
        assertFalse(res.volumeProfile().isEmpty());
    }

    @Test
    void stochasticVwapAndAdxCalculateCleanly() {
        double[] prices = new double[35];
        for (int i = 0; i < 35; i++) {
            prices[i] = 100 + (i * 1.2) + ((i % 3 == 0) ? -0.5 : 0.8);
        }
        List<CandleDto> candles = buildCandlesFromCloses(prices);

        var stoch = additionalService.calculateStochastic(candles, 14, 3);
        assertNotNull(stoch.latestK());
        assertNotNull(stoch.latestD());

        var vwap = additionalService.calculateSessionVWAP(candles);
        assertNotNull(vwap.latestVwap());

        var adx = additionalService.calculateADX(candles, 14);
        assertNotNull(adx.latestAdx());
        assertNotNull(adx.latestPlusDI());
        assertNotNull(adx.latestMinusDI());

        // Zero volume VWAP must fail cleanly
        List<CandleDto> zeroVol = List.of(
                new CandleDto("t1", new BigDecimal("100"), new BigDecimal("105"), new BigDecimal("95"), new BigDecimal("100"), BigDecimal.ZERO)
        );
        assertThrows(CalculationException.class, () -> additionalService.calculateSessionVWAP(zeroVol));
    }
}
