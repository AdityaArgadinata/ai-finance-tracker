"use client";

import "react-day-picker/style.css";
import "./date-picker.css";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Clock3, X } from "lucide-react";
import { DayPicker } from "react-day-picker";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

function parseYmd(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return undefined;
  }
  return date;
}

function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(date: Date): string {
  return `${String(date.getDate()).padStart(2, "0")} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

function extractTime(value: string): string {
  const match = /T(\d{2}:\d{2})/.exec(value);
  return match ? match[1] : "12:00";
}

function getWibNow(): { date: Date; time: string } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const map = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return {
    date: new Date(Number(map.year), Number(map.month) - 1, Number(map.day)),
    time: `${hour}:${map.minute}`,
  };
}

export function isoToWibDateTimeValue(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    const wib = getWibNow();
    return `${formatYmd(wib.date)}T${wib.time}+07:00`;
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(parsed);
  const map = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}+07:00`;
}

export interface DatePickerProps {
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  includeTime?: boolean;
  min?: string;
  max?: string;
  placeholder?: string;
  clearable?: boolean;
  required?: boolean;
  variant?: "filter" | "modal";
  ariaLabel?: string;
}

export function DatePicker({
  name,
  value,
  defaultValue = "",
  onChange,
  includeTime = false,
  min,
  max,
  placeholder = "Select date",
  clearable = false,
  required = false,
  variant = "filter",
  ariaLabel,
}: DatePickerProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = isControlled ? value : internalValue;

  const selectedDate = useMemo(() => parseYmd(currentValue), [currentValue]);
  const timeValue = useMemo(() => extractTime(currentValue), [currentValue]);

  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Date>(() => selectedDate ?? getWibNow().date);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const popoverId = useId();

  const updateValue = useCallback(
    (next: string) => {
      if (!isControlled) setInternalValue(next);
      onChange?.(next);
    },
    [isControlled, onChange],
  );

  const computePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popoverWidth = Math.min(312, window.innerWidth - 24);
    const estimatedHeight = includeTime ? 410 : 356;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= estimatedHeight || rect.top < estimatedHeight
        ? Math.min(rect.bottom + 8, window.innerHeight - estimatedHeight - 12)
        : Math.max(12, rect.top - estimatedHeight - 8);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popoverWidth - 12));
    setCoords({ top: Math.max(12, top), left });
  }, [includeTime]);

  const handleToggle = () => {
    if (!open) {
      setMonth(selectedDate ?? getWibNow().date);
      computePosition();
    }
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    const handleReposition = () => computePosition();

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, computePosition]);

  const disabledMatchers = useMemo(() => {
    const matchers: ({ before: Date } | { after: Date })[] = [];
    const minDate = min ? parseYmd(min) : undefined;
    const maxDate = max ? parseYmd(max) : undefined;
    if (minDate) matchers.push({ before: minDate });
    if (maxDate) matchers.push({ after: maxDate });
    return matchers;
  }, [min, max]);

  const handleSelectDay = (day: Date | undefined) => {
    if (!day) {
      if (clearable && !required) {
        updateValue("");
        setOpen(false);
      }
      return;
    }
    const ymd = formatYmd(day);
    if (includeTime) {
      updateValue(`${ymd}T${timeValue}+07:00`);
    } else {
      updateValue(ymd);
      setOpen(false);
    }
  };

  const handleTimeChange = (nextTime: string) => {
    const validTime = /^\d{2}:\d{2}$/.test(nextTime) ? nextTime : "00:00";
    const baseDate = selectedDate ?? getWibNow().date;
    updateValue(`${formatYmd(baseDate)}T${validTime}+07:00`);
  };

  const handlePickToday = () => {
    const wib = getWibNow();
    setMonth(wib.date);
    if (includeTime) {
      updateValue(`${formatYmd(wib.date)}T${wib.time}+07:00`);
    } else {
      updateValue(formatYmd(wib.date));
      setOpen(false);
    }
  };

  const displayText = selectedDate
    ? includeTime
      ? `${formatDisplayDate(selectedDate)}, ${timeValue}`
      : formatDisplayDate(selectedDate)
    : placeholder;

  return (
    <div className="rdp-field">
      {name && <input type="hidden" name={name} value={currentValue} required={required} />}
      <button
        ref={triggerRef}
        type="button"
        className={`rdp-trigger ${variant}${open ? " open" : ""}`}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-label={ariaLabel}
        onClick={handleToggle}
      >
        <CalendarDays className="rdp-trigger-icon" aria-hidden="true" />
        <span className={`rdp-trigger-label${selectedDate ? "" : " placeholder"}`}>{displayText}</span>
        {clearable && selectedDate && (
          <span
            role="button"
            tabIndex={0}
            className="rdp-clear-btn"
            aria-label="Clear date"
            onClick={(event) => {
              event.stopPropagation();
              updateValue("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                updateValue("");
              }
            }}
          >
            <X />
          </span>
        )}
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            id={popoverId}
            className="rdp-popover"
            role="dialog"
            aria-label="Choose date"
            style={{ top: coords.top, left: coords.left }}
            onClick={(event) => event.stopPropagation()}
          >
            <DayPicker
              mode="single"
              selected={selectedDate}
              onSelect={handleSelectDay}
              month={month}
              onMonthChange={setMonth}
              disabled={disabledMatchers}
              captionLayout="dropdown"
              startMonth={new Date(2020, 0)}
              endMonth={new Date(2035, 11)}
              showOutsideDays
            />

            {includeTime && (
              <div className="rdp-time-row">
                <span className="rdp-time-label">
                  <Clock3 /> Time (WIB)
                </span>
                <input
                  type="time"
                  className="rdp-time-input"
                  value={timeValue}
                  onChange={(event) => handleTimeChange(event.target.value)}
                />
              </div>
            )}

            <div className="rdp-footer">
              <button type="button" className="rdp-footer-btn" onClick={handlePickToday}>
                Today
              </button>
              {includeTime ? (
                <button type="button" className="rdp-footer-btn primary" onClick={() => setOpen(false)}>
                  Done
                </button>
              ) : clearable && selectedDate ? (
                <button
                  type="button"
                  className="rdp-footer-btn"
                  onClick={() => {
                    updateValue("");
                    setOpen(false);
                  }}
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
