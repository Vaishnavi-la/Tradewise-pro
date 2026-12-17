package com.tradewise.calculations.indicators;

import com.tradewise.calculations.exceptions.CalculationException;
import com.tradewise.calculations.models.CandleDto;
import com.tradewise.calculations.utils.CandleValidator;
import com.tradewise.calculations.utils.DecimalUtils;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Additional technical indicators from Section 8: Stochastic Oscillator (%K/%D), Session VWAP, and ADX.
 */
@Service
public class AdditionalIndicatorsService {

    public record StochasticPoint(String timestamp, BigDecimal percentK, BigDecimal percentD) {}

    public record StochasticResult(
            int kPeriod,
            int dPeriod,
            BigDecimal latestK,
            BigDecimal latestD,
            String observation,
            List<StochasticPoint> series,
            String formula,
            String explanation
    ) {}

    public record VWAPPoint(String timestamp, BigDecimal vwap) {}

    public record VWAPResult(
            BigDecimal latestVwap,
            List<VWAPPoint> series,
            String formula,
            String explanation
    ) {}

    public record ADXPoint(String timestamp, BigDecimal plusDI, BigDecimal minusDI, BigDecimal adx) {}

    public record ADXResult(
            int period,
            BigDecimal latestPlusDI,
            BigDecimal latestMinusDI,
            BigDecimal latestAdx,
            String trendStrengthObservation,
            List<ADXPoint> series,
            String formula,
            String explanation
    ) {}

    public StochasticResult calculateStochastic(List<CandleDto> candles, int kPeriod, int dPeriod) {
        CandleValidator.validatePeriod(kPeriod, 1, "Stochastic kPeriod");
        CandleValidator.validatePeriod(dPeriod, 1, "Stochastic dPeriod");
        CandleValidator.validateCandles(candles, kPeriod + dPeriod - 1, "Stochastic(" + kPeriod + "," + dPeriod + ")");

        int n = candles.size();
        List<BigDecimal> kRaw = new ArrayList<>(n);

        for (int i = 0; i < n; i++) {
            if (i < kPeriod - 1) {
                kRaw.add(null);
                continue;
            }
            BigDecimal lowestLow = candles.get(i - kPeriod + 1).low();
            BigDecimal highestHigh = candles.get(i - kPeriod + 1).high();
            for (int j = i - kPeriod + 1; j <= i; j++) {
                if (candles.get(j).low().compareTo(lowestLow) < 0) lowestLow = candles.get(j).low();
                if (candles.get(j).high().compareTo(highestHigh) > 0) highestHigh = candles.get(j).high();
            }
            BigDecimal range = highestHigh.subtract(lowestLow);
            if (range.compareTo(BigDecimal.ZERO) == 0) {
                kRaw.add(BigDecimal.valueOf(50));
            } else {
                BigDecimal k = DecimalUtils.safeDivide(
                        candles.get(i).close().subtract(lowestLow).multiply(BigDecimal.valueOf(100)),
                        range,
                        DecimalUtils.INTERMEDIATE_SCALE
                );
                kRaw.add(k);
            }
        }

        List<StochasticPoint> series = new ArrayList<>(n);
        for (int i = 0; i < n; i++) {
            BigDecimal kVal = kRaw.get(i);
            BigDecimal dVal = null;
            if (i >= kPeriod + dPeriod - 2) {
                BigDecimal sum = BigDecimal.ZERO;
                for (int j = i - dPeriod + 1; j <= i; j++) {
                    sum = sum.add(kRaw.get(j));
                }
                dVal = DecimalUtils.safeDivide(sum, BigDecimal.valueOf(dPeriod), DecimalUtils.INTERMEDIATE_SCALE);
            }
            series.add(new StochasticPoint(
                    candles.get(i).timestamp(),
                    DecimalUtils.roundPrice(kVal),
                    DecimalUtils.roundPrice(dVal)
            ));
        }

        StochasticPoint latest = series.get(series.size() - 1);
        String obs = latest.percentK().compareTo(BigDecimal.valueOf(80)) >= 0
                ? "UPPER_RANGE_REFERENCE (%K >= 80)"
                : (latest.percentK().compareTo(BigDecimal.valueOf(20)) <= 0
                    ? "LOWER_RANGE_REFERENCE (%K <= 20)"
                    : "MID_RANGE_REFERENCE");

        return new StochasticResult(
                kPeriod,
                dPeriod,
                latest.percentK(),
                latest.percentD(),
                obs,
                series,
                "%K = ((Close - LowestLow(" + kPeriod + ")) / (HighestHigh(" + kPeriod + ") - LowestLow(" + kPeriod + "))) × 100; %D = SMA(" + dPeriod + ") of %K",
                "Compares the latest closing price to its high-low range over " + kPeriod + " periods. Reference zones (80/20) are contextual observations, not guaranteed signals."
        );
    }

    public VWAPResult calculateSessionVWAP(List<CandleDto> candles) {
        CandleValidator.validateCandles(candles, 1, "Session VWAP");

        BigDecimal cumulativePV = BigDecimal.ZERO;
        BigDecimal cumulativeVol = BigDecimal.ZERO;
        List<VWAPPoint> series = new ArrayList<>(candles.size());

        for (CandleDto c : candles) {
            BigDecimal typicalPrice = c.high().add(c.low()).add(c.close())
                    .divide(BigDecimal.valueOf(3), DecimalUtils.INTERMEDIATE_SCALE, DecimalUtils.ROUNDING);
            cumulativePV = cumulativePV.add(typicalPrice.multiply(c.volume()));
            cumulativeVol = cumulativeVol.add(c.volume());

            BigDecimal vwap = cumulativeVol.compareTo(BigDecimal.ZERO) == 0
                    ? null
                    : DecimalUtils.roundPrice(DecimalUtils.safeDivide(cumulativePV, cumulativeVol, DecimalUtils.INTERMEDIATE_SCALE));
            series.add(new VWAPPoint(c.timestamp(), vwap));
        }

        if (cumulativeVol.compareTo(BigDecimal.ZERO) == 0) {
            throw new CalculationException("ZERO_VOLUME", "Cannot compute VWAP when cumulative session volume is zero.");
        }

        return new VWAPResult(
                series.get(series.size() - 1).vwap(),
                series,
                "Typical Price = (H + L + C) / 3; VWAP = Sum(Typical Price × Volume) / Sum(Volume)",
                "Volume-weighted average price across the intraday session. Used as an institutional benchmark rather than a guaranteed directional signal."
        );
    }

    public ADXResult calculateADX(List<CandleDto> candles, int period) {
        CandleValidator.validatePeriod(period, 2, "ADX period");
        CandleValidator.validateCandles(candles, (2 * period), "ADX(" + period + ")");

        int n = candles.size();
        BigDecimal[] tr = new BigDecimal[n];
        BigDecimal[] plusDM = new BigDecimal[n];
        BigDecimal[] minusDM = new BigDecimal[n];
        tr[0] = BigDecimal.ZERO;
        plusDM[0] = BigDecimal.ZERO;
        minusDM[0] = BigDecimal.ZERO;

        for (int i = 1; i < n; i++) {
            CandleDto curr = candles.get(i);
            CandleDto prev = candles.get(i - 1);

            BigDecimal hl = curr.high().subtract(curr.low());
            BigDecimal hpc = curr.high().subtract(prev.close()).abs();
            BigDecimal lpc = curr.low().subtract(prev.close()).abs();
            tr[i] = hl.max(hpc).max(lpc);

            BigDecimal upMove = curr.high().subtract(prev.high());
            BigDecimal downMove = prev.low().subtract(curr.low());

            plusDM[i] = (upMove.compareTo(downMove) > 0 && upMove.compareTo(BigDecimal.ZERO) > 0) ? upMove : BigDecimal.ZERO;
            minusDM[i] = (downMove.compareTo(upMove) > 0 && downMove.compareTo(BigDecimal.ZERO) > 0) ? downMove : BigDecimal.ZERO;
        }

        BigDecimal smoothTR = BigDecimal.ZERO;
        BigDecimal smoothPlus = BigDecimal.ZERO;
        BigDecimal smoothMinus = BigDecimal.ZERO;
        for (int i = 1; i <= period; i++) {
            smoothTR = smoothTR.add(tr[i]);
            smoothPlus = smoothPlus.add(plusDM[i]);
            smoothMinus = smoothMinus.add(minusDM[i]);
        }

        BigDecimal periodDec = BigDecimal.valueOf(period);
        BigDecimal periodMinusOne = BigDecimal.valueOf(period - 1L);

        List<BigDecimal> dxList = new ArrayList<>();
        BigDecimal[] plusDIArr = new BigDecimal[n];
        BigDecimal[] minusDIArr = new BigDecimal[n];
        BigDecimal[] adxArr = new BigDecimal[n];

        for (int i = period; i < n; i++) {
            if (i > period) {
                smoothTR = smoothTR.subtract(DecimalUtils.safeDivide(smoothTR, periodDec, DecimalUtils.INTERMEDIATE_SCALE)).add(tr[i]);
                smoothPlus = smoothPlus.subtract(DecimalUtils.safeDivide(smoothPlus, periodDec, DecimalUtils.INTERMEDIATE_SCALE)).add(plusDM[i]);
                smoothMinus = smoothMinus.subtract(DecimalUtils.safeDivide(smoothMinus, periodDec, DecimalUtils.INTERMEDIATE_SCALE)).add(minusDM[i]);
            }

            BigDecimal pDI = smoothTR.compareTo(BigDecimal.ZERO) == 0
                    ? BigDecimal.ZERO
                    : DecimalUtils.safeDivide(smoothPlus.multiply(BigDecimal.valueOf(100)), smoothTR, DecimalUtils.INTERMEDIATE_SCALE);
            BigDecimal mDI = smoothTR.compareTo(BigDecimal.ZERO) == 0
                    ? BigDecimal.ZERO
                    : DecimalUtils.safeDivide(smoothMinus.multiply(BigDecimal.valueOf(100)), smoothTR, DecimalUtils.INTERMEDIATE_SCALE);

            plusDIArr[i] = pDI;
            minusDIArr[i] = mDI;

            BigDecimal diSum = pDI.add(mDI);
            BigDecimal dx = diSum.compareTo(BigDecimal.ZERO) == 0
                    ? BigDecimal.ZERO
                    : DecimalUtils.safeDivide(pDI.subtract(mDI).abs().multiply(BigDecimal.valueOf(100)), diSum, DecimalUtils.INTERMEDIATE_SCALE);
            dxList.add(dx);

            if (dxList.size() == period) {
                BigDecimal dxSum = BigDecimal.ZERO;
                for (BigDecimal d : dxList) dxSum = dxSum.add(d);
                adxArr[i] = DecimalUtils.safeDivide(dxSum, periodDec, DecimalUtils.INTERMEDIATE_SCALE);
            } else if (dxList.size() > period) {
                adxArr[i] = DecimalUtils.safeDivide(
                        adxArr[i - 1].multiply(periodMinusOne).add(dx),
                        periodDec,
                        DecimalUtils.INTERMEDIATE_SCALE
                );
            }
        }

        List<ADXPoint> series = new ArrayList<>(n);
        for (int i = 0; i < n; i++) {
            series.add(new ADXPoint(
                    candles.get(i).timestamp(),
                    DecimalUtils.roundPrice(plusDIArr[i]),
                    DecimalUtils.roundPrice(minusDIArr[i]),
                    DecimalUtils.roundPrice(adxArr[i])
            ));
        }

        ADXPoint latest = series.get(series.size() - 1);
        String obs = classifyAdx(latest.adx());

        return new ADXResult(
                period,
                latest.plusDI(),
                latest.minusDI(),
                latest.adx(),
                obs,
                series,
                "+DI = 100 × Smoothed(+DM)/Smoothed(TR); -DI = 100 × Smoothed(-DM)/Smoothed(TR); DX = 100 × |+DI - -DI|/(+DI + -DI); ADX = Smoothed(DX)",
                "Measures trend strength regardless of direction (0–100). ADX above 25 often corresponds to a stronger trend; ADX below 20 suggests a range-bound market."
        );
    }

    private String classifyAdx(BigDecimal adx) {
        if (adx == null) return "INSUFFICIENT_DATA";
        if (adx.compareTo(BigDecimal.valueOf(20)) < 0) return "WEAK_OR_RANGING_TREND (ADX < 20)";
        if (adx.compareTo(BigDecimal.valueOf(25)) < 0) return "DEVELOPING_TREND (ADX 20–25)";
        return "STRONG_TREND_STRENGTH (ADX >= 25 — direction determined separately by price/+DI/-DI)";
    }
}
