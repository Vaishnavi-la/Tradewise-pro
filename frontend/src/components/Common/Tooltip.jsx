import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

export function Tooltip({ text, label = 'Financial term explanation' }) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="tooltip-wrapper"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      tabIndex={0}
      aria-label={label}
    >
      <HelpCircle size={14} />
      {open && <span className="tooltip-bubble">{text}</span>}
    </span>
  );
}
