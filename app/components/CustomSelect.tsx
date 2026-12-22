"use client";

import "./custom-select.css";
import { type ReactNode, useEffect, useState } from "react";
import {
  FloatingPortal,
  autoUpdate,
  flip,
  offset,
  shift,
  size,
  useFloating,
} from "@floating-ui/react";
import { Check, ChevronDown } from "lucide-react";

export type SelectOption = {
  value: string;
  label: string;
  icon?: ReactNode;
};

export function CustomSelect({
  name,
  value,
  options,
  onChange,
  variant = "modal",
  ariaLabel,
}: {
  name?: string;
  value: string;
  options: SelectOption[];
  onChange: (next: string) => void;
  variant?: "modal" | "filter";
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [referenceEl, setReferenceEl] = useState<HTMLButtonElement | null>(null);
  const [floatingEl, setFloatingEl] = useState<HTMLDivElement | null>(null);

  const { refs, floatingStyles } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "bottom-start",
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(6),
      flip({ padding: 12 }),
      shift({ padding: 12 }),
      size({
        padding: 12,
        apply({ rects, elements }) {
          Object.assign(elements.floating.style, {
            minWidth: `${rects.reference.width}px`,
            maxWidth: `${Math.max(rects.reference.width, 260)}px`,
          });
        },
      }),
    ],
  });

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (referenceEl?.contains(target) || floatingEl?.contains(target)) return;
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, referenceEl, floatingEl]);

  const activeOption = options.find((opt) => opt.value === value) ?? options[0];

  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        ref={(node) => {
          setReferenceEl(node);
          refs.setReference(node);
        }}
        className={`oy-select-trigger variant-${variant}${open ? " open" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="oy-select-value">
          {activeOption?.icon && <span className="oy-select-icon">{activeOption.icon}</span>}
          <span>{activeOption?.label ?? ""}</span>
        </span>
        <ChevronDown className="oy-select-chevron" />
      </button>

      {open && (
        <FloatingPortal>
          <div
            ref={(node) => {
              setFloatingEl(node);
              refs.setFloating(node);
            }}
            style={floatingStyles}
            className="oy-select-menu"
            role="listbox"
            aria-label={ariaLabel}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value || "__all__"}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`oy-select-option${isSelected ? " active" : ""}`}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  <span className="oy-select-value">
                    {opt.icon && <span className="oy-select-icon">{opt.icon}</span>}
                    <span>{opt.label}</span>
                  </span>
                  {isSelected && <Check className="oy-select-check" />}
                </button>
              );
            })}
          </div>
        </FloatingPortal>
      )}
    </>
  );
}

export function formatDigitsToIdr(digits: string): string {
  const cleaned = digits.replace(/\D/g, "");
  if (!cleaned) return "";
  return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function RupiahInput({
  name,
  value,
  onChange,
  placeholder = "0",
  required = true,
}: {
  name: string;
  value: string;
  onChange: (digits: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div className="oy-money-input">
      <span className="oy-money-prefix" aria-hidden="true">
        Rp
      </span>
      <input type="hidden" name={name} value={value} />
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        required={required}
        placeholder={placeholder}
        value={formatDigitsToIdr(value)}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
      />
    </div>
  );
}
