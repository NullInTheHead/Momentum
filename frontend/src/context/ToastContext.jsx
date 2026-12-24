import { useEffect, useState, useCallback } from 'react';
import { CircleCheck, X } from 'lucide-react';
import { ToastContext } from './hooks';

export function ToastProvider({ children }) {
  const [toast, set] = useState(null);
  const show = useCallback((text) => set({ text }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => set(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div className="toast" role="status">
          <CircleCheck size={18} />
          {toast.text}
          <button aria-label="Dismiss" onClick={() => set(null)}>
            <X size={17} />
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}
