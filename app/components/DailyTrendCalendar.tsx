"use client";

import { createElement, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  FloatingArrow,
  FloatingPortal,
  arrow,
  autoUpdate,
  flip,
  offset,
  shift,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from "@floating-ui/react";
import { getCategoryIcon } from "@/lib/category-icon";
import { formatCurrency, translateCategory } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export type DailyTrendCell =
  | { empty: true; key: string }
  | {
      empty: false;
      key: string; // YYYY-MM-DD or YYYY-MM
      label: string; // "21" or "Dec"
      fullLabel: string; // e.g. "Mon, 21 Dec" or "December 2026"
      fromDate: string; // YYYY-MM-DD
      toDate: string; // YYYY-MM-DD
      amount: number;
      count: number;
      topCategory: string | null;
      isFuture: boolean;
      isToday: boolean;
      level: number;
    };

export function DailyTrendCalendar({
  cells,
  title = "Daily trend",
  subtitle,
  mode = "day",
}: {
  cells: DailyTrendCell[];
  title?: string;
  subtitle: string;
  mode?: "day" | "month";
}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [arrowEl, setArrowEl] = useState<SVGSVGElement | null>(null);

  const selectedCell =
    selectedKey === null
      ? null
      : (cells.find((c) => !c.empty && c.key === selectedKey) as Extract<DailyTrendCell, { empty: false }> | undefined) ??
        null;

  const isOpen = selectedCell !== null;

  const { refs, floatingStyles, context } = useFloating({
    open: isOpen,
    onOpenChange: (nextOpen) => {
      if (!nextOpen) setSelectedKey(null);
    },
    placement: "top-start",
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(12),
      flip({ fallbackPlacements: ["bottom-start", "top-end", "bottom-end"] }),
      shift({ padding: 12 }),
      arrow({ element: arrowEl, padding: 14 }),
    ],
  });

  const dismiss = useDismiss(context);
  const role = useRole(context, { role: "dialog" });
  const { getFloatingProps } = useInteractions([dismiss, role]);

  return (
    <section className="dash-heatmap-section">
      <div className="dash-section-head">
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>

      {mode === "day" && (
        <div className="dash-cal-weekdays" aria-hidden="true">
          {WEEKDAYS.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
      )}

      <div className={`dash-cal-grid${mode === "month" ? " months" : ""}`}>
        {cells.map((cell) => {
          if (cell.empty) {
            return <div className="dash-cal-cell empty" key={cell.key} aria-hidden="true" />;
          }
          const isSelected = selectedKey === cell.key;
          return (
            <button
              key={cell.key}
              type="button"
              disabled={cell.isFuture}
              aria-expanded={isSelected}
              className={`dash-cal-cell${mode === "month" ? " month-cell" : ""}${cell.isFuture ? " future" : ` level-${cell.level}`}${cell.isToday ? " today" : ""}${isSelected ? " selected" : ""}`}
              onClick={(event) => {
                if (isSelected) {
                  setSelectedKey(null);
                } else {
                  refs.setReference(event.currentTarget);
                  setSelectedKey(cell.key);
                }
              }}
            >
              {cell.label}
            </button>
          );
        })}
      </div>

      <div className="dash-cal-legend" aria-hidden="true">
        <span>less</span>
        <i className="l0" />
        <i className="l1" />
        <i className="l2" />
        <i className="l3" />
        <i className="l4" />
        <span>more</span>
      </div>

      {isOpen && selectedCell && (
        <FloatingPortal>
          <div
            ref={(node) => {
              refs.setFloating(node);
            }}
            className="dash-day-popover"
            style={floatingStyles}
            {...getFloatingProps()}
          >
            <FloatingArrow
              ref={setArrowEl}
              context={context}
              className="dash-day-popover-arrow"
              width={14}
              height={7}
              tipRadius={2}
            />

            <div className="dash-day-popover-body">
              <span className="dash-day-popover-date">{selectedCell.fullLabel}</span>
              {selectedCell.count > 0 ? (
                <>
                  <strong className="dash-day-popover-amount">{formatCurrency(selectedCell.amount)}</strong>
                  <p className="dash-day-popover-meta">
                    {selectedCell.count} {selectedCell.count === 1 ? "payment" : "payments"}
                    {selectedCell.topCategory ? (
                      <>
                        {" · most on "}
                        <span className="dash-day-popover-cat">
                          {createElement(getCategoryIcon(selectedCell.topCategory))}
                          {translateCategory(selectedCell.topCategory)}
                        </span>
                      </>
                    ) : null}
                  </p>
                </>
              ) : (
                <strong className="dash-day-popover-empty">No spending</strong>
              )}
            </div>

            <Link
              className="dash-day-popover-link"
              href={{
                pathname: "/transactions",
                query: { from: selectedCell.fromDate, to: selectedCell.toDate },
              }}
              onClick={() => setSelectedKey(null)}
            >
              <span>{mode === "month" ? "See the month" : "See the day"}</span>
              <ChevronRight />
            </Link>
          </div>
        </FloatingPortal>
      )}
    </section>
  );
}
