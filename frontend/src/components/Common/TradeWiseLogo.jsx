import React from 'react';

/**
 * Bespoke TradeWise Pro vector brand mark — rising candlestick & trendline emblem.
 */
export function TradeWiseLogo({ size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <defs>
        <linearGradient id="twpLogoBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f766e" />
          <stop offset="100%" stopColor="#134e4a" />
        </linearGradient>
        <linearGradient id="twpTrend" x1="14" y1="46" x2="52" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2dd4bf" />
          <stop offset="100%" stopColor="#e5b869" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#twpLogoBg)" />
      <rect x="1" y="1" width="62" height="62" rx="15" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
      {/* Subtle stylized candlestick bars */}
      <rect x="16" y="34" width="6" height="14" rx="2" fill="rgba(45,212,191,0.35)" />
      <rect x="29" y="26" width="6" height="22" rx="2" fill="rgba(45,212,191,0.55)" />
      <rect x="42" y="18" width="6" height="30" rx="2" fill="rgba(229,184,105,0.42)" />
      {/* Crisp rising swing trendline */}
      <path
        d="M15 44 L27 32 L36 37 L49 19"
        stroke="url(#twpTrend)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="49" cy="19" r="3.6" fill="#e5b869" />
    </svg>
  );
}
