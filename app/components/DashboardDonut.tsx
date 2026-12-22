"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { getCategoryIcon } from "@/lib/category-icon";
import { formatCurrency, translateCategory } from "@/lib/utils";

const SLICE_COLORS = [
  "#93C5FD",
  "#F9A8D4",
  "#86EFAC",
  "#FDE08D",
  "#C4B5FD",
  "#FDBA74",
  "#7DD3FC",
  "#FCA5A5",
  "#99F6E4",
  "#D8B4FE",
];

function formatCompactRp(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1).replace(/\.0$/, "");
    return `${sign}Rp${val}M`;
  }
  if (abs >= 1_000) {
    const val = (abs / 1_000).toFixed(abs % 1_000 === 0 ? 0 : 1).replace(/\.0$/, "");
    return `${sign}Rp${val}k`;
  }
  return `${sign}Rp${abs}`;
}

export function DashboardDonut({
  categories,
  expense,
  elapsedDays,
  from,
  to,
}: {
  categories: [string, number][];
  expense: number;
  elapsedDays: number;
  from: string;
  to: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const activeItem = activeIndex !== null ? categories[activeIndex] : null;
  const chartData = categories.map(([name, value], index) => ({
    name,
    value,
    color: SLICE_COLORS[index % SLICE_COLORS.length],
  }));

  return (
    <section className="dash-where-section">
      <div className="dash-section-head">
        <h2>Where the money went</h2>
        <p>Tap a slice to see its details</p>
      </div>

      {!categories.length ? (
        <div className="dash-empty-box">No expenses in this period.</div>
      ) : (
        <>
          <div className="dash-donut-wrap" onMouseLeave={() => setActiveIndex(null)}>
            <div className="dash-donut-canvas">
              <ResponsiveContainer width="100%" height={204}>
                <PieChart>
                  <Pie
                    data={chartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={64}
                    outerRadius={88}
                    startAngle={90}
                    endAngle={-270}
                    paddingAngle={categories.length > 1 ? 2 : 0}
                    cornerRadius={3}
                    stroke="none"
                    isAnimationActive={false}
                    onMouseEnter={(_, index) => setActiveIndex(index)}
                    onClick={(_, index) => setActiveIndex((prev) => (prev === index ? null : index))}
                  >
                    {chartData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={entry.color}
                        fillOpacity={activeIndex === null || activeIndex === index ? 1 : 0.28}
                        style={{ cursor: "pointer", transition: "fill-opacity 0.15s ease" }}
                      />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="dash-donut-center" aria-live="polite">
              <span>{activeItem ? translateCategory(activeItem[0]) : "Money out"}</span>
              <strong>{formatCompactRp(activeItem ? activeItem[1] : expense)}</strong>
              <small>
                {activeItem
                  ? `${expense ? Math.round((activeItem[1] / expense) * 100) : 0}% of spend`
                  : `${categories.length} ${categories.length === 1 ? "category" : "categories"}`}
              </small>
            </div>
          </div>

          <div className="dash-cat-panel">
            {categories.map(([category, amount], index) => {
              const Icon = getCategoryIcon(category);
              const share = expense ? Math.round((amount / expense) * 100) : 0;
              const dailyAvg = Math.round(amount / Math.max(1, elapsedDays));
              const color = SLICE_COLORS[index % SLICE_COLORS.length];
              const isSelected = activeIndex === index;

              return (
                <Link
                  key={category}
                  className={`dash-cat-row${isSelected ? " active" : ""}`}
                  href={{ pathname: "/transactions", query: { category, from, to } }}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                >
                  <span
                    className="dash-cat-icon"
                    style={{ background: `${color}40`, color }}
                    aria-hidden="true"
                  >
                    <Icon />
                  </span>
                  <div className="dash-cat-info">
                    <b>{translateCategory(category)}</b>
                    <small>
                      {share}% · {formatCompactRp(dailyAvg)}/day
                    </small>
                  </div>
                  <div className="dash-cat-right">
                    <strong>{formatCurrency(amount)}</strong>
                    <ChevronRight />
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
