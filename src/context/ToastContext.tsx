import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ToastViewport } from '../components/Toast';
import {
  dismissToastById,
  enqueueToast,
  type ShowToastInput,
  type ToastItem,
} from '../utils/feedbackPrimitives';

interface ToastContextValue {
  showToast: (input: ShowToastInput) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

const NOOP_CONTEXT: ToastContextValue = {
  showToast: (input) => input.id ?? 'noop-toast',
  dismissToast: () => {},
  clearToasts: () => {},
};

const ToastContext = createContext<ToastContextValue>(NOOP_CONTEXT);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((input: ShowToastInput) => {
    const id = input.id?.trim() || `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => enqueueToast(prev, { ...input, id }, Date.now()));
    return id;
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => dismissToastById(prev, id));
  }, []);

  const clearToasts = useCallback(() => {
    setToasts([]);
  }, []);

  const value = useMemo(
    () => ({ showToast, dismissToast, clearToasts }),
    [showToast, dismissToast, clearToasts],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
