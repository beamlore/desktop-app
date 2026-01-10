import { useEffect, useState, createContext, useContext, useCallback, type ReactNode } from "react";
import { X, CheckCircle, AlertCircle, Zap } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type ToastType = "success" | "error" | "info";

interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

interface ToastContextValue {
  toast: (type: ToastType, message: string, duration?: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}

interface ToastProviderProps {
  children: ReactNode;
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (type: ToastType, message: string, duration = 3000) => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev, { id, type, message, duration }]);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </ToastContext.Provider>
  );
}

interface ToastContainerProps {
  toasts: Toast[];
  onRemove: (id: string) => void;
}

function ToastContainer({ toasts, onRemove }: ToastContainerProps) {
  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onRemove={onRemove} />
        ))}
      </AnimatePresence>
    </div>
  );
}

interface ToastItemProps {
  toast: Toast;
  onRemove: (id: string) => void;
}

function ToastItem({ toast, onRemove }: ToastItemProps) {
  useEffect(() => {
    if (!toast.duration) return;

    const timer = setTimeout(() => {
      onRemove(toast.id);
    }, toast.duration);

    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, onRemove]);

  const config = {
    success: {
      icon: CheckCircle,
      color: "#22c55e",
      glow: "rgba(34, 197, 94, 0.4)",
      label: "SYSTEM OK",
    },
    error: {
      icon: AlertCircle,
      color: "#ef4444",
      glow: "rgba(239, 68, 68, 0.4)",
      label: "ALERT",
    },
    info: {
      icon: Zap,
      color: "#3b82f6",
      glow: "rgba(59, 130, 246, 0.4)",
      label: "INFO",
    },
  };

  const { icon: Icon, color, glow, label } = config[toast.type];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 20, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className="relative min-w-[280px] max-w-sm overflow-hidden"
    >
      <div
        className="relative"
        style={{
          background: `linear-gradient(135deg, rgba(0,0,0,0.85) 0%, rgba(10,10,10,0.9) 100%)`,
          border: `1px solid ${color}40`,
          clipPath: "polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px))",
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none opacity-10"
          style={{
            background: `repeating-linear-gradient(
              0deg,
              transparent,
              transparent 2px,
              ${color}20 2px,
              ${color}20 4px
            )`,
          }}
        />

        <div
          className="absolute top-0 left-0 w-3 h-3"
          style={{
            borderTop: `2px solid ${color}`,
            borderLeft: `2px solid ${color}`,
          }}
        />
        <div
          className="absolute bottom-0 right-0 w-3 h-3"
          style={{
            borderBottom: `2px solid ${color}`,
            borderRight: `2px solid ${color}`,
          }}
        />

        <div className="relative px-4 py-3">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <Icon
                className="w-3.5 h-3.5"
                style={{ color, filter: `drop-shadow(0 0 4px ${glow})` }}
                strokeWidth={2}
              />
              <span
                className="text-[9px] font-bold uppercase tracking-[0.2em]"
                style={{ color }}
              >
                {label}
              </span>
            </div>
            <button
              onClick={() => onRemove(toast.id)}
              className="p-1 text-text-muted hover:text-text-primary transition-colors"
            >
              <X className="w-3 h-3" strokeWidth={2} />
            </button>
          </div>

          <p className="text-[12px] text-text-primary font-medium leading-relaxed">
            {toast.message}
          </p>

          <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
            <span className="text-[8px] text-text-muted mono uppercase tracking-wider">
              {new Date().toLocaleTimeString("en-US", { hour12: false })}
            </span>
            <div className="flex items-center gap-1">
              <div
                className="w-1.5 h-1.5 rounded-full animate-pulse"
                style={{ backgroundColor: color, boxShadow: `0 0 6px ${glow}` }}
              />
              <span className="text-[8px] mono uppercase tracking-wider" style={{ color }}>
                LIVE
              </span>
            </div>
          </div>
        </div>

        <div
          className="absolute left-0 top-0 bottom-0 w-[2px]"
          style={{
            background: `linear-gradient(180deg, ${color} 0%, transparent 100%)`,
            boxShadow: `0 0 10px ${glow}`,
          }}
        />

        {toast.duration && (
          <motion.div
            className="absolute bottom-0 left-0 h-[2px]"
            style={{ backgroundColor: color }}
            initial={{ width: "100%" }}
            animate={{ width: "0%" }}
            transition={{ duration: toast.duration / 1000, ease: "linear" }}
          />
        )}
      </div>
    </motion.div>
  );
}
