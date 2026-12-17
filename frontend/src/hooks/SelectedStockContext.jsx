import React, { createContext, useContext, useState } from 'react';

const SelectedStockContext = createContext(null);

export const TIMEFRAME_OPTIONS = [
  { value: '15m', label: '15 Min' },
  { value: '30m', label: '30 Min' },
  { value: '1h', label: '1 Hour' },
  { value: '4h', label: '4 Hours' },
  { value: '1d', label: 'Daily' },
  { value: '1w', label: 'Weekly' },
  { value: '1M', label: 'Monthly' },
];

export function SelectedStockProvider({ children }) {
  const [selectedStock, setSelectedStock] = useState(null);
  const [timeframe, setTimeframe] = useState('1d');

  return (
    <SelectedStockContext.Provider
      value={{
        selectedStock,
        setSelectedStock,
        timeframe,
        setTimeframe,
      }}
    >
      {children}
    </SelectedStockContext.Provider>
  );
}

export function useSelectedStock() {
  const ctx = useContext(SelectedStockContext);
  if (!ctx) {
    throw new Error('useSelectedStock must be used within SelectedStockProvider');
  }
  return ctx;
}
