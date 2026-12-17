package com.tradewise.calculations;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class CalculationControllersTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void pivotPointEndpointCalculatesLevels() throws Exception {
        String payload = """
                {
                  "previousHigh": 120,
                  "previousLow": 100,
                  "previousClose": 110
                }
                """;

        mockMvc.perform(post("/api/internal/analysis/pivot-points")
                        .contentType(MediaType.APPLICATION_JSON_VALUE)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.pivot").value(110.0))
                .andExpect(jsonPath("$.data.r1").value(120.0))
                .andExpect(jsonPath("$.data.s1").value(100.0));
    }

    @Test
    void riskRewardEndpointValidatesAndComputesRatio() throws Exception {
        String payload = """
                {
                  "direction": "LONG",
                  "entryPrice": 200,
                  "stopLossPrice": 190,
                  "targetPrice": 220,
                  "quantity": 10
                }
                """;

        mockMvc.perform(post("/api/internal/calculator/risk-reward")
                        .contentType(MediaType.APPLICATION_JSON_VALUE)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.riskRewardRatio").value(2.0))
                .andExpect(jsonPath("$.data.breakEvenWinRatePercent").value(33.3333));
    }

    @Test
    void smaEndpointReturns422ForInsufficientCandles() throws Exception {
        String payload = """
                {
                  "period": 20,
                  "candles": [
                    {"timestamp":"2026-12-01","open":100,"high":105,"low":98,"close":102,"volume":1000}
                  ]
                }
                """;

        mockMvc.perform(post("/api/internal/analysis/sma")
                        .contentType(MediaType.APPLICATION_JSON_VALUE)
                        .content(payload))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.errorCode").value("INSUFFICIENT_DATA"));
    }

    @Test
    void smaEndpointReturns400ForEmptyCandles() throws Exception {
        String payload = """
                {
                  "period": 5,
                  "candles": []
                }
                """;

        mockMvc.perform(post("/api/internal/analysis/sma")
                        .contentType(MediaType.APPLICATION_JSON_VALUE)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));
    }
}
