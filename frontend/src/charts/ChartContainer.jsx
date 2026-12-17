import React, { useEffect, useRef } from 'react';
import { createChart } from 'lightweight-charts';

/**
 * Reusable TradingView Lightweight Charts mount point.
 * In Phase 4, OHLCV candles, volume histograms, EMA/SMA overlays, and S/R zones bind directly here.
 */
export function ChartContainer({ theme = 'dark', height = 360, emptyLabel }) {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return undefined;

    const isDark = theme === 'dark';
    const chart = createChart(containerRef.current, {
      height,
      layout: {
        background: { color: isDark ? '#111827' : '#ffffff' },
        textColor: isDark ? '#94a3b8' : '#475569',
      },
      grid: {
        vertLines: { color: isDark ? '#1f2a40' : '#e2e8f0' },
        horzLines: { color: isDark ? '#1f2a40' : '#e2e8f0' },
      },
      rightPriceScale: {
        borderColor: isDark ? '#1f2a40' : '#cbd5e1',
      },
      timeScale: {
        borderColor: isDark ? '#1f2a40' : '#cbd5e1',
      },
    });

    const handleResize = () => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [theme, height]);

  return (
    <div style={{ position: 'relative' }}>
      <div ref={containerRef} style={{ width: '100%', height }} />
      {emptyLabel && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            pointerEvents: 'none',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <span className="badge badge-info">{emptyLabel}</span>
        </div>
      )}
    </div>
  );
}
