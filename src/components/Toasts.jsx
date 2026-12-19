import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ICONS = { success: CheckCircle2, error: AlertCircle, warn: AlertTriangle, info: Info };

export default function Toasts({ toasts, onDismiss }) {
  return (
    <div className="toasts">
      {toasts.map((t) => {
        const Icon = ICONS[t.type] || Info;
        return (
          <div className={`toast ${t.type}`} key={t.id}>
            <span className="toast-icon"><Icon size={16} /></span>
            <span className="toast-msg">{t.msg}</span>
            <button className="toast-close" onClick={() => onDismiss(t.id)}><X size={13} /></button>
          </div>
        );
      })}
    </div>
  );
}
