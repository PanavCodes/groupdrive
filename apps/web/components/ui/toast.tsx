"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (item: Omit<ToastItem, "id">) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);

  const pushToast = React.useCallback((item: Omit<ToastItem, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [...prev, { ...item, id }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((x) => x.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 pointer-events-none"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              "pointer-events-auto flex items-start gap-2.5 rounded-[var(--r-md)] border bg-[var(--surface)] p-3.5 shadow-[var(--sh-2)]",
              item.tone === "error" && "border-[var(--danger)]",
              item.tone === "success" && "border-[var(--accent)]",
              item.tone === "info" && "border-[var(--border)]"
            )}
          >
            {item.tone === "success" && (
              <CheckCircle2 className="h-4 w-4 text-[var(--success)] mt-0.5 shrink-0" aria-hidden="true" />
            )}
            {item.tone === "error" && (
              <AlertCircle className="h-4 w-4 text-[var(--danger)] mt-0.5 shrink-0" aria-hidden="true" />
            )}
            {item.tone === "info" && (
              <Info className="h-4 w-4 text-[var(--info)] mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium text-[var(--text)]">{item.title}</p>
              {item.description ? <p className="text-xs text-[var(--muted)] mt-0.5">{item.description}</p> : null}
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
              className="rounded p-1 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    return { pushToast: () => undefined };
  }
  return ctx;
}
