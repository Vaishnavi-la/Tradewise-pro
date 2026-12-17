import { useCallback, useEffect, useState } from 'react';
import { fetchStockHistory, fetchStockQuote } from '../services/api';

/**
 * Shared hook to load authorised OHLCV history (and optional quote) for the selected stock & timeframe.
 */
export function useStockHistory(symbol, exchange = '', timeframe = '1d', limit = 250) {
  const [history, setHistory] = useState(null);
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!symbol) {
      setHistory(null);
      setQuote(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [histRes, quoteRes] = await Promise.allSettled([
        fetchStockHistory(symbol, timeframe, exchange, limit),
        fetchStockQuote(symbol, exchange),
      ]);

      if (histRes.status === 'fulfilled') {
        setHistory(histRes.value.data);
      } else {
        setHistory(null);
        setError(
          histRes.reason?.response?.data?.message ||
            'Unable to fetch historical OHLCV data from authorised provider.'
        );
      }

      if (quoteRes.status === 'fulfilled') {
        setQuote(quoteRes.value.data);
      } else {
        setQuote(null);
      }
    } finally {
      setLoading(false);
    }
  }, [symbol, exchange, timeframe, limit]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    history,
    candles: history?.candles || [],
    quote,
    loading,
    error,
    refresh: load,
  };
}
