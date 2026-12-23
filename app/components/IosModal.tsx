"use client";

import { useEffect, useState, type ReactNode } from "react";

const CLOSE_DURATION_MS = 220;

type IosModalProps<T> = {
  open: boolean;
  data: T;
  onClose: () => void;
  canClose?: boolean;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  className?: string;
  children: (value: T) => ReactNode;
};

export function IosModal<T>({
  open,
  data,
  onClose,
  canClose = true,
  ariaLabelledBy,
  ariaLabel,
  className = "transaction-modal",
  children,
}: IosModalProps<T>) {
  const [snapshot, setSnapshot] = useState<{ visible: boolean; value: T }>({
    visible: open,
    value: data,
  });

  if (open && (!snapshot.visible || snapshot.value !== data)) {
    setSnapshot({ visible: true, value: data });
  }

  useEffect(() => {
    if (open || !snapshot.visible) return;
    const timer = window.setTimeout(() => {
      setSnapshot((prev) => ({ ...prev, visible: false }));
    }, CLOSE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [open, snapshot.visible]);

  useEffect(() => {
    if (!open || !canClose) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, canClose, onClose]);

  if (!open && !snapshot.visible) return null;

  const isClosing = !open && snapshot.visible;
  const activeValue = open ? data : snapshot.value;

  return (
    <div
      className={`${className}${isClosing ? " closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      onClick={(event) => {
        if (event.target === event.currentTarget && canClose && !isClosing) {
          onClose();
        }
      }}
    >
      {children(activeValue)}
    </div>
  );
}
