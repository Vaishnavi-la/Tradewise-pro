import React, { useMemo, useState } from 'react';
import { FORMULAS } from '../utils/navigation';
import { StatusBadge } from '../components/Common/StatusBadge';

export function FormulaLibraryPage() {
  const [filter, setFilter] = useState('');

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return FORMULAS;
    return FORMULAS.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.explanation.toLowerCase().includes(q)
    );
  }, [filter]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Formula Library</h1>
          <p className="page-subtitle">
            Every calculated output in TradeWise Pro discloses its exact formula, implemented
            exclusively in the Java Spring Boot calculation engine.
          </p>
        </div>
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter formulas (e.g. EMA, Pivot, ATR, Risk)..."
          style={{
            padding: '9px 12px',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            minWidth: 260,
          }}
        />
      </div>

      <div className="grid-2">
        {filtered.map((item) => (
          <div key={item.id} className="card">
            <div className="card-header">
              <h2 className="card-title">{item.name}</h2>
              <StatusBadge status="HISTORICAL" label={item.category} />
            </div>
            <code className="formula-code mono">{item.formula}</code>
            <p className="metric-meta" style={{ lineHeight: 1.55, marginBottom: 10 }}>
              {item.explanation}
            </p>
            <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              Implementation: {item.engine}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
