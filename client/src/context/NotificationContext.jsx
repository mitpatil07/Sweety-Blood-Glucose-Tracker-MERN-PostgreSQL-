import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, Trash2, X } from 'lucide-react';

const NotificationContext = createContext(null);

const DEFAULT_DURATION = 4000;
const EXIT_ANIMATION_MS = 220;

const ICONS = {
  success: CheckCircle2,
  delete: Trash2,
  error: AlertCircle,
  info: Info,
};

export function NotificationProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const nextIdRef = useRef(1);

  const clearTimer = useCallback((id) => {
    const entry = timersRef.current.get(id);
    if (entry) {
      clearTimeout(entry.hide);
      clearTimeout(entry.remove);
      timersRef.current.delete(id);
    }
  }, []);

  const dismissNotification = useCallback(
    (id) => {
      clearTimer(id);
      setToasts((prev) =>
        prev.map((toast) => (toast.id === id ? { ...toast, closing: true } : toast))
      );
      const removeTimer = setTimeout(() => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
        timersRef.current.delete(id);
      }, EXIT_ANIMATION_MS);
      timersRef.current.set(id, { hide: null, remove: removeTimer });
    },
    [clearTimer]
  );

  const notify = useCallback(
    ({ type = 'success', title, message = '', duration = DEFAULT_DURATION }) => {
      const id = nextIdRef.current++;
      const toast = { id, type, title, message, duration, closing: false };

      setToasts((prev) => [...prev.slice(-3), toast]);

      if (duration > 0) {
        const hideTimer = setTimeout(() => {
          dismissNotification(id);
        }, duration);
        timersRef.current.set(id, { hide: hideTimer, remove: null });
      }

      return id;
    },
    [dismissNotification]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((entry) => {
        clearTimeout(entry.hide);
        clearTimeout(entry.remove);
      });
      timers.clear();
    };
  }, []);

  return (
    <NotificationContext.Provider value={{ notify, dismissNotification }}>
      {children}
      <div
        className="toast-viewport"
        aria-live="polite"
        aria-relevant="additions text"
      >
        {toasts.map((toast) => {
          const Icon = ICONS[toast.type] || CheckCircle2;
          const role = toast.type === 'error' ? 'alert' : 'status';

          return (
            <div
              key={toast.id}
              className={`toast toast-${toast.type}${toast.closing ? ' toast-closing' : ''}`}
              role={role}
            >
              <span className="toast-icon" aria-hidden="true">
                <Icon size={18} />
              </span>

              <div className="toast-content">
                <div className="toast-title">{toast.title}</div>
                {toast.message ? <div className="toast-message">{toast.message}</div> : null}
              </div>

              <button
                type="button"
                className="toast-close"
                onClick={() => dismissNotification(toast.id)}
                aria-label="Dismiss notification"
              >
                <X size={15} />
              </button>

              {toast.duration > 0 && !toast.closing ? (
                <span
                  className="toast-progress"
                  style={{ animationDuration: `${toast.duration}ms` }}
                  aria-hidden="true"
                />
              ) : null}
            </div>
          );
        })}
      </div>
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return ctx;
}
