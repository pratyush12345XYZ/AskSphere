import React, { createContext, useContext, useState, useCallback } from "react";
import { X, CheckCircle, AlertTriangle, AlertCircle, Info } from "lucide-react";

export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  addToast: (message: string, type?: ToastType) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((message: string, type: ToastType = "info") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    
    // Auto dismiss after 5 seconds
    setTimeout(() => {
      removeToast(id);
    }, 5000);
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      {/* Toast Stack Container */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full">
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onClose={removeToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
};

// Toast Card Component
const ToastCard: React.FC<{ toast: ToastItem; onClose: (id: string) => void }> = ({ toast, onClose }) => {
  const icons = {
    success: <CheckCircle className="text-success" size={16} />,
    error: <AlertCircle className="text-danger" size={16} />,
    warning: <AlertTriangle className="text-warning" size={16} />,
    info: <Info className="text-info" size={16} />,
  };

  const bgBorderColors = {
    success: "bg-bg-surface border-l-4 border-l-success",
    error: "bg-bg-surface border-l-4 border-l-danger",
    warning: "bg-bg-surface border-l-4 border-l-warning",
    info: "bg-bg-surface border-l-4 border-l-info",
  };

  return (
    <div
      className={`
        flex items-start gap-3 p-4 rounded-sm border border-border-default shadow-md select-none
        transform transition-all duration-180 ease-out translate-y-0 opacity-100
        ${bgBorderColors[toast.type]}
      `}
      role="alert"
    >
      <span className="mt-0.5">{icons[toast.type]}</span>
      <p className="flex-1 text-sm font-medium text-text-primary leading-tight">
        {toast.message}
      </p>
      <button
        onClick={() => onClose(toast.id)}
        className="text-text-muted hover:text-text-primary p-0.5 transition-interactive cursor-pointer"
        aria-label="dismiss toast"
      >
        <X size={14} />
      </button>
    </div>
  );
};
export default ToastProvider;
