import React from 'react';
import { CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react';

interface StatusTextProps {
  status: string;
  className?: string;
}

// Clean unboxed semantic status indicator: icon + explicit label (no pill capsules)
export const StatusText: React.FC<StatusTextProps> = ({ status, className = '' }) => {
  const s = (status || '').toLowerCase();

  if (s === 'succeeded' || s === 'completed' || s === 'verified' || s === 'active') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap ${className}`}>
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{s === 'succeeded' ? 'Verified' : s.charAt(0).toUpperCase() + s.slice(1)}</span>
      </span>
    );
  }
  if (s === 'needs_reconciliation' || s === 'warning') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap ${className}`}>
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>Needs Status Check</span>
      </span>
    );
  }
  if (s === 'pending' || s === 'processing' || s === 'initialized') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap ${className}`}>
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>{s.charAt(0).toUpperCase() + s.slice(1)}</span>
      </span>
    );
  }
  if (s === 'failed' || s === 'suspended' || s === 'reversed') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap ${className}`}>
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{s.charAt(0).toUpperCase() + s.slice(1)}</span>
      </span>
    );
  }
  return <span className={`text-xs font-medium text-slate-600 ${className}`}>{status || '—'}</span>;
};
