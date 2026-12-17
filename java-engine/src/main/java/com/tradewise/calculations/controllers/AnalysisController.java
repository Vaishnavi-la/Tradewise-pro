package com.tradewise.calculations.controllers;

import com.tradewise.calculations.indicators.*;
import com.tradewise.calculations.models.ApiResponse;
import com.tradewise.calculations.models.CandleDto;
import com.tradewise.calculations.support.PivotPointService;
import com.tradewise.calculations.support.SupportResistanceService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/internal/analysis")
public class AnalysisController {

    private final EMAService emaService;
    private final SMAService smaService;
    private final RSIService rsiService;
    private final MACDService macdService;
    private final BollingerBandsService bollingerBandsService;
    private final ATRService atrService;
    private final VolumeAnalysisService volumeAnalysisService;
    private final AdditionalIndicatorsService additionalIndicatorsService;
    private final CandlestickMetricsService candlestickMetricsService;
    private final SupportResistanceService supportResistanceService;
    private final PivotPointService pivotPointService;

    public AnalysisController(
            EMAService emaService,
            SMAService smaService,
            RSIService rsiService,
            MACDService macdService,
            BollingerBandsService bollingerBandsService,
            ATRService atrService,
            VolumeAnalysisService volumeAnalysisService,
            AdditionalIndicatorsService additionalIndicatorsService,
            CandlestickMetricsService candlestickMetricsService,
            SupportResistanceService supportResistanceService,
            PivotPointService pivotPointService
    ) {
        this.emaService = emaService;
        this.smaService = smaService;
        this.rsiService = rsiService;
        this.macdService = macdService;
        this.bollingerBandsService = bollingerBandsService;
        this.atrService = atrService;
        this.volumeAnalysisService = volumeAnalysisService;
        this.additionalIndicatorsService = additionalIndicatorsService;
        this.candlestickMetricsService = candlestickMetricsService;
        this.supportResistanceService = supportResistanceService;
        this.pivotPointService = pivotPointService;
    }

    public record EmaRequest(@NotEmpty List<@Valid CandleDto> candles, Integer period, List<Integer> periods) {}
    public record SmaRequest(@NotEmpty List<@Valid CandleDto> candles, Integer period) {}
    public record RsiRequest(@NotEmpty List<@Valid CandleDto> candles, Integer period, BigDecimal overbought, BigDecimal oversold) {}
    public record MacdRequest(@NotEmpty List<@Valid CandleDto> candles, Integer fastPeriod, Integer slowPeriod, Integer signalPeriod) {}
    public record BollingerRequest(@NotEmpty List<@Valid CandleDto> candles, Integer period, BigDecimal stdDevMultiplier) {}
    public record AtrRequest(@NotEmpty List<@Valid CandleDto> candles, Integer period) {}
    public record VolumeRequest(@NotEmpty List<@Valid CandleDto> candles, Integer lookbackPeriod, BigDecimal spikeThreshold, Boolean includeVolumeProfile) {}
    public record StochasticRequest(@NotEmpty List<@Valid CandleDto> candles, Integer kPeriod, Integer dPeriod) {}
    public record CandlesOnlyRequest(@NotEmpty List<@Valid CandleDto> candles) {}
    public record AdxRequest(@NotEmpty List<@Valid CandleDto> candles, Integer period) {}
    public record SupportResistanceRequest(@NotEmpty List<@Valid CandleDto> candles, Integer swingLookback, BigDecimal clusterTolerancePercent) {}
    public record PivotPointRequest(@NotNull BigDecimal previousHigh, @NotNull BigDecimal previousLow, @NotNull BigDecimal previousClose) {}

    @PostMapping("/ema")
    public ApiResponse<Object> ema(@Valid @RequestBody EmaRequest req) {
        if (req.periods() != null && !req.periods().isEmpty()) {
            return ApiResponse.ok(emaService.calculateMultiple(req.candles(), req.periods()));
        }
        int period = req.period() == null ? 20 : req.period();
        return ApiResponse.ok(emaService.calculate(req.candles(), period));
    }

    @PostMapping("/sma")
    public ApiResponse<SMAService.SMAResult> sma(@Valid @RequestBody SmaRequest req) {
        int period = req.period() == null ? 20 : req.period();
        return ApiResponse.ok(smaService.calculate(req.candles(), period));
    }

    @PostMapping("/rsi")
    public ApiResponse<RSIService.RSIResult> rsi(@Valid @RequestBody RsiRequest req) {
        int period = req.period() == null ? 14 : req.period();
        return ApiResponse.ok(rsiService.calculate(req.candles(), period, req.overbought(), req.oversold()));
    }

    @PostMapping("/macd")
    public ApiResponse<MACDService.MACDResult> macd(@Valid @RequestBody MacdRequest req) {
        int fast = req.fastPeriod() == null ? 12 : req.fastPeriod();
        int slow = req.slowPeriod() == null ? 26 : req.slowPeriod();
        int sig = req.signalPeriod() == null ? 9 : req.signalPeriod();
        return ApiResponse.ok(macdService.calculate(req.candles(), fast, slow, sig));
    }

    @PostMapping("/bollinger")
    public ApiResponse<BollingerBandsService.BollingerResult> bollinger(@Valid @RequestBody BollingerRequest req) {
        int period = req.period() == null ? 20 : req.period();
        return ApiResponse.ok(bollingerBandsService.calculate(req.candles(), period, req.stdDevMultiplier()));
    }

    @PostMapping("/atr")
    public ApiResponse<ATRService.ATRResult> atr(@Valid @RequestBody AtrRequest req) {
        int period = req.period() == null ? 14 : req.period();
        return ApiResponse.ok(atrService.calculate(req.candles(), period));
    }

    @PostMapping("/volume")
    public ApiResponse<VolumeAnalysisService.VolumeAnalysisResult> volume(@Valid @RequestBody VolumeRequest req) {
        int lookback = req.lookbackPeriod() == null ? 20 : req.lookbackPeriod();
        boolean includeProfile = Boolean.TRUE.equals(req.includeVolumeProfile());
        return ApiResponse.ok(volumeAnalysisService.analyze(req.candles(), lookback, req.spikeThreshold(), includeProfile));
    }

    @PostMapping("/stochastic")
    public ApiResponse<AdditionalIndicatorsService.StochasticResult> stochastic(@Valid @RequestBody StochasticRequest req) {
        int k = req.kPeriod() == null ? 14 : req.kPeriod();
        int d = req.dPeriod() == null ? 3 : req.dPeriod();
        return ApiResponse.ok(additionalIndicatorsService.calculateStochastic(req.candles(), k, d));
    }

    @PostMapping("/vwap")
    public ApiResponse<AdditionalIndicatorsService.VWAPResult> vwap(@Valid @RequestBody CandlesOnlyRequest req) {
        return ApiResponse.ok(additionalIndicatorsService.calculateSessionVWAP(req.candles()));
    }

    @PostMapping("/adx")
    public ApiResponse<AdditionalIndicatorsService.ADXResult> adx(@Valid @RequestBody AdxRequest req) {
        int period = req.period() == null ? 14 : req.period();
        return ApiResponse.ok(additionalIndicatorsService.calculateADX(req.candles(), period));
    }

    @PostMapping("/candlesticks")
    public ApiResponse<CandlestickMetricsService.CandlestickResponse> candlesticks(@Valid @RequestBody CandlesOnlyRequest req) {
        return ApiResponse.ok(candlestickMetricsService.calculate(req.candles()));
    }

    @PostMapping("/support-resistance")
    public ApiResponse<SupportResistanceService.SupportResistanceResult> supportResistance(@Valid @RequestBody SupportResistanceRequest req) {
        int lookback = req.swingLookback() == null ? 3 : req.swingLookback();
        return ApiResponse.ok(supportResistanceService.detect(req.candles(), lookback, req.clusterTolerancePercent()));
    }

    @PostMapping("/pivot-points")
    public ApiResponse<PivotPointService.PivotPointResult> pivotPoints(@Valid @RequestBody PivotPointRequest req) {
        return ApiResponse.ok(pivotPointService.calculate(req.previousHigh(), req.previousLow(), req.previousClose()));
    }
}
