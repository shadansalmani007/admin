import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { APP_TOAST_EVENT, showToast as emitToast } from "../../utils/toast";

const ToastContext = createContext(null);

const TOAST_TONE_MAP = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  error: "border-rose-200 bg-rose-50 text-rose-800",
  info: "border-indigo-200 bg-indigo-50 text-indigo-800",
};

function ToastViewport({ toasts, dismissToast }) {
  if (toasts.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-full max-w-sm flex-col gap-3">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto rounded-2xl border px-4 py-3 shadow-lg ${TOAST_TONE_MAP[toast.type] || TOAST_TONE_MAP.info}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              {toast.title ? <p className="text-sm font-bold">{toast.title}</p> : null}
              <p className="text-sm font-medium">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-xs font-bold uppercase tracking-[0.16em] opacity-70 transition hover:opacity-100"
            >
              Close
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    function handleToast(event) {
      const detail = event?.detail;

      if (!detail?.message) {
        return;
      }

      setToasts((current) => [...current, detail].slice(-4));

      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== detail.id));
      }, 4000);
    }

    window.addEventListener(APP_TOAST_EVENT, handleToast);
    return () => window.removeEventListener(APP_TOAST_EVENT, handleToast);
  }, []);

  const value = useMemo(
    () => ({
      showToast: emitToast,
    }),
    [],
  );

  function dismissToast(id) {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} dismissToast={dismissToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used inside ToastProvider");
  }

  return context;
}
