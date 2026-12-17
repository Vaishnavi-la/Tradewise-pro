import React, { useEffect, useMemo, useRef } from 'react';
import { createChart, CrosshairMode, LineStyle } from 'lightweight-charts';
import {
  computeCandleAnatomy,
  isIntradayTimeframe,
  normalizeCandlesForChart,
  normalizeLineSeriesForChart,
} from '../utils/chartUtils';

/**
 * Interactive TradingView Lightweight Charts Candlestick Canvas.
 * Supports OHLC candles, volume histogram, EMA/SMA line overlays, S/R zones,
 * pivot points, manually adjustable price levels, zoom/pan, and crosshair OHLC inspection.
 */
export function CandlestickChart({
  candles = [],
  timeframe = '1d',
  theme = 'dark',
  height = 440,
  showVolume = true,
  overlays = [],
  priceLevels = [],
  onHoverCandle,
}) {
  const containerRef = useRef(null);
  const hoverCallbackRef = useRef(onHoverCandle);
  hoverCallbackRef.current = onHoverCandle;

  const normalizedCandles = useMemo(
    () => normalizeCandlesForChart(candles, timeframe),
    [candles, timeframe]
  );

  const candleByTimeMap = useMemo(() => {
    const map = new Map();
    for (const c of normalizedCandles) {
      map.set(String(c.time), c);
    }
    return map;
  }, [normalizedCandles]);

  useEffect(() => {
    if (!containerRef.current) return undefined;

    const isDark = theme === 'dark';
    const chart = createChart(containerRef.current, {
      height,
      layout: {
        background: { color: isDark ? '#14181e' : '#ffffff' },
        textColor: isDark ? '#a1aab8' : '#525b66',
      },
      grid: {
        vertLines: { color: isDark ? '#212731' : '#ece9e1' },
        horzLines: { color: isDark ? '#212731' : '#ece9e1' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
      },
      rightPriceScale: {
        borderColor: isDark ? '#232a35' : '#e5e2d9',
      },
      timeScale: {
        borderColor: isDark ? '#232a35' : '#e5e2d9',
        timeVisible: isIntradayTimeframe(timeframe),
        secondsVisible: false,
      },
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: isDark ? '#34d399' : '#047857',
      downColor: isDark ? '#fb7185' : '#be123c',
      borderUpColor: isDark ? '#34d399' : '#047857',
      borderDownColor: isDark ? '#fb7185' : '#be123c',
      wickUpColor: isDark ? '#34d399' : '#047857',
      wickDownColor: isDark ? '#fb7185' : '#be123c',
    });

    candleSeries.setData(
      normalizedCandles.map(({ time, open, high, low, close }) => ({
        time,
        open,
        high,
        low,
        close,
      }))
    );

    if (showVolume && normalizedCandles.length > 0) {
      const volumeSeries = chart.addHistogramSeries({
        priceFormat: { type: 'volume' },
        priceScaleId: 'volume',
      });
      chart.priceScale('volume').applyOptions({
        scaleMargins: {
          top: 0.78,
          bottom: 0,
        },
      });
      volumeSeries.setData(
        normalizedCandles.map((c) => ({
          time: c.time,
          value: c.volume,
          color: c.close >= c.open ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)',
        }))
      );
    }

    // EMA / SMA / Bollinger / VWAP line overlays
    for (const overlay of overlays) {
      if (!overlay?.series?.length) continue;
      const lineSeries = chart.addLineSeries({
        color: overlay.color || '#38bdf8',
        lineWidth: overlay.lineWidth || 2,
        lineStyle: overlay.dashed ? LineStyle.Dashed : LineStyle.Solid,
        title: overlay.label || '',
        priceLineVisible: false,
      });
      lineSeries.setData(normalizeLineSeriesForChart(overlay.series, timeframe));
    }

    // Support/Resistance zones, Pivot Points, and Manually Adjustable Price Levels
    for (const lvl of priceLevels) {
      if (lvl?.price === null || lvl?.price === undefined || Number.isNaN(Number(lvl.price))) {
        continue;
      }
      candleSeries.createPriceLine({
        price: Number(lvl.price),
        color: lvl.color || '#f59e0b',
        lineWidth: lvl.lineWidth || 1,
        lineStyle: lvl.dashed ? LineStyle.Dashed : LineStyle.Solid,
        axisLabelVisible: true,
        title: lvl.title || '',
      });
    }

    if (normalizedCandles.length > 0) {
      chart.timeScale().fitContent();
      if (hoverCallbackRef.current) {
        hoverCallbackRef.current(
          computeCandleAnatomy(normalizedCandles[normalizedCandles.length - 1])
        );
      }
    }

    chart.subscribeCrosshairMove((param) => {
      if (!hoverCallbackRef.current) return;
      if (!param || !param.time) {
        const last = normalizedCandles[normalizedCandles.length - 1];
        hoverCallbackRef.current(last ? computeCandleAnatomy(last) : null);
        return;
      }
      const key = typeof param.time === 'object'
        ? `${param.time.year}-${String(param.time.month).padStart(2, '0')}-${String(param.time.day).padStart(2, '0')}`
        : String(param.time);
      const matched = candleByTimeMap.get(key);
      if (matched) {
        hoverCallbackRef.current(computeCandleAnatomy(matched));
      }
    });

    const handleResize = () => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    };

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    if (observer && containerRef.current) {
      observer.observe(containerRef.current);
    }
    window.addEventListener('resize', handleResize);
    handleResize();

    return () => {
      window.removeEventListener('resize', handleResize);
      if (observer) observer.disconnect();
      chart.remove();
    };
  }, [normalizedCandles, candleByTimeMap, timeframe, theme, height, showVolume, overlays, priceLevels]);

  return <div ref={containerRef} style={{ width: '100%', height }} />;
}
