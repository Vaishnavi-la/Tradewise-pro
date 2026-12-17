import React from 'react';

const VARIANT_MAP = {
  UP: 'badge-success',
  HEALTHY: 'badge-success',
  CONNECTED: 'badge-success',
  LIVE: 'badge-success',
  DEGRADED: 'badge-warning',
  DELAYED: 'badge-warning',
  NOT_CONFIGURED_PHASE_3: 'badge-warning',
  UNREACHABLE: 'badge-danger',
  DISCONNECTED: 'badge-danger',
  HISTORICAL: 'badge-info',
  SIMULATED: 'badge-neutral',
};

export function StatusBadge({ status, label }) {
  const variant = VARIANT_MAP[status] || 'badge-neutral';
  return <span className={`badge ${variant}`}>{label || status}</span>;
}
