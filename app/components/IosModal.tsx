"use client";

import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";

const CLOSE_DURATION_MS = 220;

let activeScrollLocks = 0;

function lockBodyScroll() {
  activeScrollLocks += 1;
  if (activeScrollLocks === 1) {
    document.documentElement.classList.add("modal-scroll-lock");
    document.body.classList.add("modal-scroll-lock");
  }
}

function unlockBodyScroll() {
  activeScrollLocks = Math.max(0, activeScrollLocks - 1);
  if (activeScrollLocks === 0) {
    document.documentElement.classList.remove("modal-scroll-lock");
    document.body.classList.remove("modal-scroll-lock");
  }
}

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

  const dragRef = useRef<{
    active: boolean;
    startY: number;
    startTime: number;
    deltaY: number;
    sheet: HTMLElement | null;
  }>({ active: false, startY: 0, startTime: 0, deltaY: 0, sheet: null });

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
    if (!open) return;
    lockBodyScroll();
    return () => unlockBodyScroll();
  }, [open]);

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

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (!canClose || isClosing || window.innerWidth > 760) return;
    const sheet = event.currentTarget.firstElementChild as HTMLElement | null;
    if (!sheet || sheet.scrollTop > 0) return;
    const touch = event.touches[0];
    if (!touch) return;
    dragRef.current = {
      active: true,
      startY: touch.clientY,
      startTime: Date.now(),
      deltaY: 0,
      sheet,
    };
  };

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || !drag.sheet) return;
    const touch = event.touches[0];
    if (!touch) return;
    const deltaY = touch.clientY - drag.startY;
    if (deltaY <= 0) {
      if (drag.deltaY > 0) {
        drag.deltaY = 0;
        drag.sheet.style.transform = "";
      }
      return;
    }
    drag.deltaY = deltaY;
    drag.sheet.style.animation = "none";
    drag.sheet.style.transition = "none";
    drag.sheet.style.transform = `translateY(${deltaY}px)`;
  };

  const handleTouchEnd = () => {
    const drag = dragRef.current;
    if (!drag.active || !drag.sheet) return;
    const { sheet, deltaY, startTime } = drag;
    drag.active = false;
    drag.sheet = null;

    if (deltaY <= 0) return;

    const elapsed = Math.max(1, Date.now() - startTime);
    const velocity = deltaY / elapsed;

    if (deltaY > 90 || (deltaY > 40 && velocity > 0.45)) {
      sheet.style.transition = "";
      sheet.style.transform = "";
      sheet.style.animation = "";
      onClose();
    } else {
      sheet.style.transition = "transform 0.22s cubic-bezier(0.32, 0.72, 0, 1)";
      sheet.style.transform = "translateY(0)";
      window.setTimeout(() => {
        sheet.style.transition = "";
        sheet.style.transform = "";
        sheet.style.animation = "";
      }, 220);
    }
  };

  return (
    <div
      className={`${className}${isClosing ? " closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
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
