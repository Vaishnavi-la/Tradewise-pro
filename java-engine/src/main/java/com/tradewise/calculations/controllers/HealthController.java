package com.tradewise.calculations.controllers;

import com.tradewise.calculations.models.ApiResponse;
import com.tradewise.calculations.models.HealthResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/internal")
public class HealthController {

    private static final List<String> PLANNED_MODULES = List.of(
            "EMAService",
            "SMAService",
            "RSIService",
            "MACDService",
            "ATRService",
            "BollingerBandsService",
            "VolumeAnalysisService",
            "SupportResistanceService",
            "PivotPointService",
            "PositionSizingService",
            "RiskRewardService",
            "EntryCalculationService",
            "StopLossService",
            "TargetPriceService",
            "ExpectancyService"
    );

    @GetMapping("/health")
    public ApiResponse<HealthResponse> health() {
        HealthResponse payload = new HealthResponse(
                "tradewise-java-calculation-engine",
                "UP",
                "0.2.0-phase2",
                System.getProperty("java.version"),
                "Phase 2 — Full Calculation Engine Active",
                PLANNED_MODULES,
                Instant.now()
        );
        return ApiResponse.ok(payload);
    }
}
