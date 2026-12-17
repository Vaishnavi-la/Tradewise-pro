package com.tradewise.calculations.controllers;

import com.tradewise.calculations.models.ApiResponse;
import com.tradewise.calculations.risk.*;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/internal/calculator")
public class CalculatorController {

    private final EntryCalculationService entryCalculationService;
    private final StopLossService stopLossService;
    private final TargetPriceService targetPriceService;
    private final PositionSizingService positionSizingService;
    private final RiskRewardService riskRewardService;
    private final GapSlippageService gapSlippageService;
    private final ExpectancyService expectancyService;
    private final TradingCostService tradingCostService;

    public CalculatorController(
            EntryCalculationService entryCalculationService,
            StopLossService stopLossService,
            TargetPriceService targetPriceService,
            PositionSizingService positionSizingService,
            RiskRewardService riskRewardService,
            GapSlippageService gapSlippageService,
            ExpectancyService expectancyService,
            TradingCostService tradingCostService
    ) {
        this.entryCalculationService = entryCalculationService;
        this.stopLossService = stopLossService;
        this.targetPriceService = targetPriceService;
        this.positionSizingService = positionSizingService;
        this.riskRewardService = riskRewardService;
        this.gapSlippageService = gapSlippageService;
        this.expectancyService = expectancyService;
        this.tradingCostService = tradingCostService;
    }

    @PostMapping("/entry")
    public ApiResponse<EntryCalculationService.EntryResult> entry(@Valid @RequestBody EntryCalculationService.EntryRequest req) {
        return ApiResponse.ok(entryCalculationService.calculate(req));
    }

    @PostMapping("/stop-loss")
    public ApiResponse<StopLossService.StopLossResult> stopLoss(@Valid @RequestBody StopLossService.StopLossRequest req) {
        return ApiResponse.ok(stopLossService.calculate(req));
    }

    @PostMapping("/target")
    public ApiResponse<TargetPriceService.TargetResult> target(@Valid @RequestBody TargetPriceService.TargetRequest req) {
        return ApiResponse.ok(targetPriceService.calculate(req));
    }

    @PostMapping("/position-size")
    public ApiResponse<PositionSizingService.PositionSizeResult> positionSize(@Valid @RequestBody PositionSizingService.PositionSizeRequest req) {
        return ApiResponse.ok(positionSizingService.calculate(req));
    }

    @PostMapping("/risk-reward")
    public ApiResponse<RiskRewardService.RiskRewardResult> riskReward(@Valid @RequestBody RiskRewardService.RiskRewardRequest req) {
        return ApiResponse.ok(riskRewardService.calculate(req));
    }

    @PostMapping("/gap")
    public ApiResponse<GapSlippageService.GapResult> gap(@Valid @RequestBody GapSlippageService.GapRequest req) {
        return ApiResponse.ok(gapSlippageService.calculateGap(req));
    }

    @PostMapping("/slippage")
    public ApiResponse<GapSlippageService.SlippageResult> slippage(@Valid @RequestBody GapSlippageService.SlippageRequest req) {
        return ApiResponse.ok(gapSlippageService.calculateSlippage(req));
    }

    @PostMapping("/expectancy")
    public ApiResponse<ExpectancyService.ExpectancyResult> expectancy(@Valid @RequestBody ExpectancyService.ExpectancyRequest req) {
        return ApiResponse.ok(expectancyService.calculate(req));
    }

    @PostMapping("/trading-cost")
    public ApiResponse<TradingCostService.TradingCostResult> tradingCost(@Valid @RequestBody TradingCostService.TradingCostRequest req) {
        return ApiResponse.ok(tradingCostService.calculate(req));
    }
}
