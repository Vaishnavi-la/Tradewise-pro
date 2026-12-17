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
 * Volume analysis: Average Volume, Relative Volume, Volume Change %, Spikes, Bullish/Bearish Volume, Trend & Optional Volume Profile.
 */
@Service
public class VolumeAnalysisService {

    public record VolumeProfileBucket(
            BigDecimal priceFrom,
            BigDecimal priceTo,
            BigDecimal totalVolume,
            BigDecimal sharePercent,
            boolean highVolumeNode
    ) {}

    public record VolumeAnalysisResult(
            int lookbackPeriod,
            BigDecimal currentVolume,
            BigDecimal previousVolume,
            BigDecimal averageVolume,
            BigDecimal relativeVolume,
            BigDecimal volumeChangePercent,
            boolean volumeSpike,
            BigDecimal spikeThreshold,
            BigDecimal bullishCandleVolume,
            BigDecimal bearishCandleVolume,
            String volumeTrend,
            String priceVolumeObservation,
            List<VolumeProfileBucket> volumeProfile,
            String formula,
            String explanation
    ) {}

    public VolumeAnalysisResult analyze(List<CandleDto> candles, int lookbackPeriod, BigDecimal spikeThreshold, boolean includeVolumeProfile) {
        CandleValidator.validatePeriod(lookbackPeriod, 1, "Volume lookbackPeriod");
        CandleValidator.validateCandles(candles, Math.max(2, lookbackPeriod), "Volume Analysis");

        BigDecimal threshold = spikeThreshold == null ? new BigDecimal("1.5") : spikeThreshold;
        if (threshold.compareTo(BigDecimal.ZERO) <= 0) {
            throw new CalculationException("INVALID_THRESHOLD", "Volume spike threshold must be positive.");
        }

        int n = candles.size();
        int start = n - lookbackPeriod;
        BigDecimal sumVolume = BigDecimal.ZERO;
        BigDecimal bullishVol = BigDecimal.ZERO;
        BigDecimal bearishVol = BigDecimal.ZERO;

        for (int i = start; i < n; i++) {
            CandleDto c = candles.get(i);
            sumVolume = sumVolume.add(c.volume());
            if (c.close().compareTo(c.open()) >= 0) {
                bullishVol = bullishVol.add(c.volume());
            } else {
                bearishVol = bearishVol.add(c.volume());
            }
        }

        BigDecimal avgVol = DecimalUtils.safeDivide(sumVolume, BigDecimal.valueOf(lookbackPeriod), DecimalUtils.INTERMEDIATE_SCALE);
        CandleDto latest = candles.get(n - 1);
        CandleDto previous = candles.get(n - 2);

        BigDecimal relVol = avgVol.compareTo(BigDecimal.ZERO) == 0
                ? null
                : DecimalUtils.roundRatio(DecimalUtils.safeDivide(latest.volume(), avgVol, DecimalUtils.INTERMEDIATE_SCALE));

        BigDecimal volChangePct = previous.volume().compareTo(BigDecimal.ZERO) == 0
                ? null
                : DecimalUtils.roundPercent(
                        DecimalUtils.safeDivide(
                                latest.volume().subtract(previous.volume()).multiply(BigDecimal.valueOf(100)),
                                previous.volume(),
                                DecimalUtils.INTERMEDIATE_SCALE
                        )
                );

        boolean spike = relVol != null && relVol.compareTo(threshold) >= 0;

        String trend = determineVolumeTrend(candles, start, n);
        String priceVolumeObs = observePriceVolume(latest, previous, relVol, spike);
        List<VolumeProfileBucket> profile = includeVolumeProfile ? buildVolumeProfile(candles, 8) : List.of();

        return new VolumeAnalysisResult(
                lookbackPeriod,
                DecimalUtils.roundPrice(latest.volume()),
                DecimalUtils.roundPrice(previous.volume()),
                DecimalUtils.roundPrice(avgVol),
                relVol,
                volChangePct,
                spike,
                DecimalUtils.roundRatio(threshold),
                DecimalUtils.roundPrice(bullishVol),
                DecimalUtils.roundPrice(bearishVol),
                trend,
                priceVolumeObs,
                profile,
                "Avg Volume = Sum(Vol) / N; Relative Volume = Current Vol / Avg Vol; Volume Change % = ((Current - Previous) / Previous) × 100",
                "Evaluates trading participation relative to recent norms. High volume can confirm interest in a move, but volume never guarantees future price direction."
        );
    }

    private String determineVolumeTrend(List<CandleDto> candles, int start, int end) {
        int count = end - start;
        if (count < 4) {
            return "INSUFFICIENT_DATA";
        }
        int mid = start + (count / 2);
        BigDecimal firstHalf = BigDecimal.ZERO;
        BigDecimal secondHalf = BigDecimal.ZERO;
        for (int i = start; i < mid; i++) firstHalf = firstHalf.add(candles.get(i).volume());
        for (int i = mid; i < end; i++) secondHalf = secondHalf.add(candles.get(i).volume());

        BigDecimal firstAvg = DecimalUtils.safeDivide(firstHalf, BigDecimal.valueOf(mid - start), DecimalUtils.INTERMEDIATE_SCALE);
        BigDecimal secondAvg = DecimalUtils.safeDivide(secondHalf, BigDecimal.valueOf(end - mid), DecimalUtils.INTERMEDIATE_SCALE);

        if (firstAvg.compareTo(BigDecimal.ZERO) == 0) {
            return secondAvg.compareTo(BigDecimal.ZERO) > 0 ? "EXPANDING" : "FLAT";
        }
        BigDecimal ratio = DecimalUtils.safeDivide(secondAvg, firstAvg, DecimalUtils.INTERMEDIATE_SCALE);
        if (ratio.compareTo(new BigDecimal("1.10")) > 0) return "EXPANDING";
        if (ratio.compareTo(new BigDecimal("0.90")) < 0) return "CONTRACTING";
        return "STABLE";
    }

    private String observePriceVolume(CandleDto latest, CandleDto previous, BigDecimal relVol, boolean spike) {
        int priceCmp = latest.close().compareTo(previous.close());
        if (relVol == null) {
            return "ZERO_BASELINE_VOLUME (Average volume is zero; confirmation unavailable)";
        }
        if (priceCmp > 0 && spike) {
            return "POSITIVE_PRICE_HIGH_VOLUME (Price rose with above-average participation — supportive observation, not a guarantee)";
        }
        if (priceCmp < 0 && spike) {
            return "NEGATIVE_PRICE_HIGH_VOLUME (Price declined with elevated participation — cautionary observation)";
        }
        if (priceCmp > 0) {
            return "POSITIVE_PRICE_MODERATE_OR_LOW_VOLUME (Price rose without a volume spike)";
        }
        if (priceCmp < 0) {
            return "NEGATIVE_PRICE_MODERATE_OR_LOW_VOLUME (Price declined on moderate or subdued volume)";
        }
        return "FLAT_PRICE_SESSION";
    }

    private List<VolumeProfileBucket> buildVolumeProfile(List<CandleDto> candles, int bins) {
        BigDecimal minLow = candles.get(0).low();
        BigDecimal maxHigh = candles.get(0).high();
        BigDecimal grandTotal = BigDecimal.ZERO;

        for (CandleDto c : candles) {
            if (c.low().compareTo(minLow) < 0) minLow = c.low();
            if (c.high().compareTo(maxHigh) > 0) maxHigh = c.high();
            grandTotal = grandTotal.add(c.volume());
        }
        if (grandTotal.compareTo(BigDecimal.ZERO) == 0 || maxHigh.compareTo(minLow) == 0) {
            return List.of();
        }

        BigDecimal step = DecimalUtils.safeDivide(maxHigh.subtract(minLow), BigDecimal.valueOf(bins), DecimalUtils.INTERMEDIATE_SCALE);
        BigDecimal[] bucketVols = new BigDecimal[bins];
        for (int i = 0; i < bins; i++) bucketVols[i] = BigDecimal.ZERO;

        for (CandleDto c : candles) {
            BigDecimal typicalPrice = c.high().add(c.low()).add(c.close())
                    .divide(BigDecimal.valueOf(3), DecimalUtils.INTERMEDIATE_SCALE, DecimalUtils.ROUNDING);
            int idx = typicalPrice.subtract(minLow)
                    .divide(step, 0, java.math.RoundingMode.FLOOR)
                    .intValue();
            idx = Math.max(0, Math.min(bins - 1, idx));
            bucketVols[idx] = bucketVols[idx].add(c.volume());
        }

        BigDecimal maxBucketVol = BigDecimal.ZERO;
        for (BigDecimal bv : bucketVols) {
            if (bv.compareTo(maxBucketVol) > 0) maxBucketVol = bv;
        }
        BigDecimal hvnCutoff = maxBucketVol.multiply(new BigDecimal("0.75"));

        List<VolumeProfileBucket> buckets = new ArrayList<>(bins);
        for (int i = 0; i < bins; i++) {
            BigDecimal from = minLow.add(step.multiply(BigDecimal.valueOf(i)));
            BigDecimal to = minLow.add(step.multiply(BigDecimal.valueOf(i + 1L)));
            BigDecimal share = DecimalUtils.safeDivide(
                    bucketVols[i].multiply(BigDecimal.valueOf(100)), grandTotal, DecimalUtils.INTERMEDIATE_SCALE);
            buckets.add(new VolumeProfileBucket(
                    DecimalUtils.roundPrice(from),
                    DecimalUtils.roundPrice(to),
                    DecimalUtils.roundPrice(bucketVols[i]),
                    DecimalUtils.roundPercent(share),
                    bucketVols[i].compareTo(hvnCutoff) >= 0 && bucketVols[i].compareTo(BigDecimal.ZERO) > 0
            ));
        }
        return buckets;
    }
}
