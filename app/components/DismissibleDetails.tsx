"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { usePathname } from "next/navigation";

export function DismissibleDetails({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  const positionCard = () => {
    const details = ref.current;
    const summary = details?.querySelector(":scope > summary");
    if (details?.open && summary) {
      details.style.setProperty("--popover-top", `${summary.getBoundingClientRect().bottom + 14}px`);
    }
  };

  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => {
      const details = ref.current;
      const target = event.target as Node;
      if (!details || !details.open) return;
      const summary = details.querySelector(":scope > summary");
      const card = details.querySelector(":scope > .profile-popover, :scope > .mobile-links, :scope > .tx-overflow-popover");
      if (!summary?.contains(target) && !card?.contains(target)) details.open = false;
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && ref.current?.open) ref.current.open = false;
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const handleClick = (event: MouseEvent<HTMLDetailsElement>) => {
    const target = event.target as HTMLElement | null;
    if (!target || !ref.current?.open) return;
    if (target.closest("summary")) return;
    if (target.closest("a, button")) {
      ref.current.open = false;
    }
  };

  return (
    <details className={className} ref={ref} onToggle={positionCard} onClick={handleClick}>
      {children}
    </details>
  );
}
