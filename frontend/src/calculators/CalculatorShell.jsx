import React from 'react';
import { Calculator } from 'lucide-react';
import { EmptyState } from '../components/Common/FeedbackStates';
import { StatusBadge } from '../components/Common/StatusBadge';

/**
 * Shared wrapper for Phase 6 trade calculators backed by the Java Spring Boot engine.
 */
export function CalculatorShell({ title, subtitle, formula, explanation, targetPhase = 'Phase 6' }) {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
        <StatusBadge status="SIMULATED" label={`Java-Backed • ${targetPhase}`} />
      </div>

      {formula && (
        <div className="card" style={{ marginBottom: 18 }}>
          <div className="card-header">
            <h2 className="card-title">Transparent Mathematical Formula</h2>
          </div>
          <code className="formula-code mono">{formula}</code>
          <p className="metric-meta" style={{ margin: 0 }}>
            {explanation}
          </p>
        </div>
      )}

      <EmptyState
        icon={<Calculator size={32} />}
        title={`${title} Interactive Panel`}
        badge={<StatusBadge status="HISTORICAL" label={`Scheduled for ${targetPhase}`} />}
        description="To avoid duplicating math between Node.js and Java, this interactive calculator connects to the Spring Boot calculation endpoints built in Phase 2 and wired into full UI calculators in Phase 6."
      />
    </div>
  );
}
