"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";

export interface SpendingTrendPoint {
  label: string;
  current: number | null;
  previous: number;
}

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

export function SpendingTrendChart({
  data,
  currentLabel,
  previousLabel,
  startLabel,
  endLabel,
  subtitle,
}: {
  data: SpendingTrendPoint[];
  currentLabel: string;
  previousLabel: string;
  startLabel: string;
  endLabel: string;
  subtitle: string;
}) {
  return (
    <section className="dash-trend-section">
      <div className="dash-section-head">
        <h2>Spending trend</h2>
        <p>{subtitle}</p>
      </div>

      <div className="dash-trend-chart">
        <ResponsiveContainer width="100%" height={180}>
          <LineChart data={data} margin={{ top: 14, right: 10, left: 10, bottom: 4 }}>
            <XAxis dataKey="label" hide />
            <Tooltip
              cursor={{ stroke: "#a1a1a6", strokeDasharray: "3 3", strokeWidth: 1 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const point = payload[0]?.payload as SpendingTrendPoint | undefined;
                if (!point) return null;
                return (
                  <div className="dash-trend-tooltip">
                    {point.current !== null && (
                      <div className="dash-trend-pill primary">
                        <i />
                        <span>{currentLabel}</span>
                        <b>{formatCompactRp(point.current)}</b>
                      </div>
                    )}
                    <div className="dash-trend-pill secondary">
                      <i />
                      <span>{previousLabel}</span>
                      <b>{formatCompactRp(point.previous)}</b>
                    </div>
                  </div>
                );
              }}
            />
            <Line
              type="monotone"
              dataKey="previous"
              stroke="#a1a1a6"
              strokeWidth={1.6}
              strokeDasharray="4 4"
              dot={false}
              activeDot={{ r: 4, fill: "#ffffff", stroke: "#a1a1a6", strokeWidth: 2 }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="current"
              stroke="#1e9e4a"
              strokeWidth={2.25}
              dot={false}
              activeDot={{ r: 4.5, fill: "#1e9e4a", stroke: "#ffffff", strokeWidth: 2 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
        <div className="dash-trend-axis">
          <span>{startLabel}</span>
          <span>{endLabel}</span>
        </div>
      </div>
    </section>
  );
}
