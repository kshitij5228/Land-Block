import React, { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = "info", title = "", duration = 4800) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type, title }]);
    if (duration > 0) {
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
    return id;
  }, []);

  const icons = {
    success: <CheckCircle2 size={16} color="#8fd3c2" style={{ flexShrink: 0, marginTop: 2 }} />,
    error: <XCircle size={16} color="#f3a6a6" style={{ flexShrink: 0, marginTop: 2 }} />,
    warning: <AlertTriangle size={16} color="#f5cb86" style={{ flexShrink: 0, marginTop: 2 }} />,
    info: <Info size={16} color="#9bc0e8" style={{ flexShrink: 0, marginTop: 2 }} />,
  };

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div className="toast-container" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {icons[t.type] || icons.info}
            <div style={{ flex: 1, minWidth: 0 }}>
              {t.title && <div style={{ fontWeight: 600, marginBottom: 1 }}>{t.title}</div>}
              <div style={{ color: "rgba(255,255,255,0.88)", wordBreak: "break-word" }}>{t.message}</div>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              style={{ background: "none", border: "none", color: "rgba(255,255,255,0.65)", padding: 2, display: "flex" }}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  return ctx || { showToast: () => {}, dismissToast: () => {} };
}
