package com.tradewise.calculations.risk;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

/**
 * User-configurable Trading Cost, Breakeven Points, and Net Hypothetical Outcome Calculator.
 * Statutory taxes & brokerage rates vary by broker, jurisdiction, and delivery vs. intraday segment;
 * users supply or review their own rate assumptions.
 */
@Service
public class TradingCostService {

    public record TradingCostRequest(
            BigDecimal buyPrice,
            BigDecimal sellPrice,
            Long quantity,
            BigDecimal brokeragePerOrder,
            BigDecimal statutoryTaxAndExchangePercent,
            BigDecimal gstOnBrokeragePercent
    ) {}

    public record TradingCostResult(
            BigDecimal buyValue,
            BigDecimal sellValue,
            BigDecimal totalTurnover,
            BigDecimal totalBrokerage,
            BigDecimal gstOnBrokerage,
            BigDecimal statutoryAndExchangeCharges,
            BigDecimal totalEstimatedCosts,
            BigDecimal breakevenPointsPerShare,
            BigDecimal grossProfitLoss,
            BigDecimal netProfitLoss,
            String formula,
            String explanation
    ) {}

    public TradingCostResult calculate(TradingCostRequest req) {
        if (req == null || req.buyPrice() == null || req.sellPrice() == null || req.quantity() == null) {
            throw new CalculationException("NULL_INPUT", "buyPrice, sellPrice, and quantity are required.");
        }
        if (req.buyPrice().compareTo(BigDecimal.ZERO) <= 0 || req.sellPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_PRICE", "buyPrice and sellPrice must be positive.");
        }
        if (req.quantity() <= 0) {
            throw new CalculationException("INVALID_QUANTITY", "Quantity must be at least 1 share.");
        }

        BigDecimal brokeragePerOrder = req.brokeragePerOrder() == null ? BigDecimal.ZERO : req.brokeragePerOrder();
        BigDecimal taxPct = req.statutoryTaxAndExchangePercent() == null ? BigDecimal.ZERO : req.statutoryTaxAndExchangePercent();
        BigDecimal gstPct = req.gstOnBrokeragePercent() == null ? new BigDecimal("18") : req.gstOnBrokeragePercent();

        if (brokeragePerOrder.compareTo(BigDecimal.ZERO) < 0
                || taxPct.compareTo(BigDecimal.ZERO) < 0
                || gstPct.compareTo(BigDecimal.ZERO) < 0) {
            throw new CalculationException("INVALID_RATE", "Brokerage, tax, and GST rates cannot be negative.");
        }

        BigDecimal qty = BigDecimal.valueOf(req.quantity());
        BigDecimal buyValue = req.buyPrice().multiply(qty);
        BigDecimal sellValue = req.sellPrice().multiply(qty);
        BigDecimal turnover = buyValue.add(sellValue);

        BigDecimal totalBrokerage = brokeragePerOrder.multiply(BigDecimal.valueOf(2));
        BigDecimal gst = DecimalUtils.safeDivide(totalBrokerage.multiply(gstPct), BigDecimal.valueOf(100), DecimalUtils.INTERMEDIATE_SCALE);
        BigDecimal statutory = DecimalUtils.safeDivide(turnover.multiply(taxPct), BigDecimal.valueOf(100), DecimalUtils.INTERMEDIATE_SCALE);
        BigDecimal totalCosts = totalBrokerage.add(gst).add(statutory);

        BigDecimal breakevenPerShare = DecimalUtils.safeDivide(totalCosts, qty, DecimalUtils.INTERMEDIATE_SCALE);
        BigDecimal grossPnl = sellValue.subtract(buyValue);
        BigDecimal netPnl = grossPnl.subtract(totalCosts);

        return new TradingCostResult(
                DecimalUtils.roundPrice(buyValue),
                DecimalUtils.roundPrice(sellValue),
                DecimalUtils.roundPrice(turnover),
                DecimalUtils.roundPrice(totalBrokerage),
                DecimalUtils.roundPrice(gst),
                DecimalUtils.roundPrice(statutory),
                DecimalUtils.roundPrice(totalCosts),
                DecimalUtils.roundPrice(breakevenPerShare),
                DecimalUtils.roundPrice(grossPnl),
                DecimalUtils.roundPrice(netPnl),
                "Turnover = (Buy + Sell) × Qty; Total Costs = (2 × Brokerage) + GST + (Turnover × Statutory%); Breakeven/Share = Total Costs / Qty; Net P&L = Gross P&L - Total Costs",
                "Estimates round-trip transaction drag using your broker and statutory charge assumptions (e.g., brokerage, STT, stamp duty, exchange & SEBI charges, GST). Always verify exact schedules with your broker."
        );
    }
}
