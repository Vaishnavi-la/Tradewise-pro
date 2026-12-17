import React from 'react';
import { Shield } from 'lucide-react';

export function DisclaimerBanner() {
  return (
    <div className="disclaimer-bar" role="note">
      <Shield size={13} color="var(--accent-secondary)" style={{ flexShrink: 0 }} />
      <span>
        <strong>Research &amp; Educational Platform:</strong> TradeWise Pro does not execute real
        orders, never guarantees profits, and labels every data state (Live / Delayed / Historical
        / Simulated) transparently.
      </span>
    </div>
  );
}
