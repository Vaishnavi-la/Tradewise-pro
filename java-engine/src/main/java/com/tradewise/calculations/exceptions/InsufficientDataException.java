package com.tradewise.calculations.exceptions;

public class InsufficientDataException extends CalculationException {
    public InsufficientDataException(String message) {
        super("INSUFFICIENT_DATA", message);
    }
}
