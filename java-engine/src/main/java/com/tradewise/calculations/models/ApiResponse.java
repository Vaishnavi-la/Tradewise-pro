package com.tradewise.calculations.models;

import java.time.Instant;
import java.util.Map;

public record ApiResponse<T>(
        boolean success,
        T data,
        String errorCode,
        String message,
        Map<String, String> fieldErrors,
        Instant timestamp
) {
    public static <T> ApiResponse<T> ok(T data) {
        return new ApiResponse<>(true, data, null, null, null, Instant.now());
    }

    public static <T> ApiResponse<T> error(String errorCode, String message, Map<String, String> fieldErrors) {
        return new ApiResponse<>(false, null, errorCode, message, fieldErrors, Instant.now());
    }
}
