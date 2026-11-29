"use client";

import { useState } from "react";
import Link from "next/link";
import { PieChart } from "react-minimal-pie-chart";
import { translateCategory } from "@/lib/utils";

const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const colors = ["#c5ff4a", "#72d6b9", "#f4c95d", "#f28b82", "#8ea7ff", "#c79af2", "#66c7e8", "#e8e3d5", "#9cb56b", "#d98ca3"];

export function SpendingCategories({ categories, expense, from, to }: { categories: [string, number][]; expense: number; from?: string; to?: string }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const activeCategory = hovered === null ? undefined : categories[hovered];

  return (
    <article className="card category-card">
      <div className="card-title"><h2>Spending categories</h2></div>
      {!categories.length && <p className="category-empty">No expenses in this period.</p>}
      {categories.length > 0 && <div className="category-chart">
        <div className="category-chart-visual" role="img" aria-label="Expense distribution by category" onMouseLeave={() => setHovered(null)}><PieChart
          className="category-pie"
          startAngle={-90}
          data={categories.map(([category, amount], index) => ({
            title: `${translateCategory(category)}: ${currency.format(amount)}`,
            value: amount,
            color: colors[index % colors.length],
          }))}
          onMouseOver={(_, index) => setHovered(index)}
          segmentsStyle={(index) => ({
            opacity: hovered === null || hovered === index ? 1 : 0.24,
            transition: "opacity .15s",
          })}
        />{activeCategory && <div className="category-pie-tooltip"><i style={{ background: colors[hovered! % colors.length] }} /><b>{translateCategory(activeCategory[0])}</b><span>{currency.format(activeCategory[1])}</span><em>{Math.round(activeCategory[1] / expense * 100)}%</em></div>}</div>
        <div className="category-chart-legend">{categories.map(([category, amount], index) => <Link href={{ pathname: "/transactions", query: { category, ...(from ? { from } : {}), ...(to ? { to } : {}) } }} key={category}><i style={{ background: colors[index % colors.length] }} /><span><b>{translateCategory(category)}</b><small>{currency.format(amount)}</small></span><em>{Math.round((amount / expense) * 100)}%</em></Link>)}</div>
      </div>}
    </article>
  );
}
