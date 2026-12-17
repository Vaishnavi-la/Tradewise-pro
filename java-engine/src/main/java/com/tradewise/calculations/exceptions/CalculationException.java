package com.tradewise.calculations.exceptions;

public class CalculationException extends RuntimeException {
    private final String errorCode;

    public CalculationException(String errorCode, String message) {
        super(message);
        this.errorCode = errorCode;
    }

    public String getErrorCode() {
        return errorCode;
    }
}
