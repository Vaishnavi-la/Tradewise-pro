package com.tradewise.calculations.models;

import java.time.Instant;
import java.util.List;

public record HealthResponse(
        String service,
        String status,
        String version,
        String javaRuntime,
        String phase,
        List<String> plannedModules,
        Instant timestamp
) {
}
