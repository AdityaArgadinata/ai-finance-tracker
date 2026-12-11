import "./analytics.css";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  CreditCard,
  Gauge,
  Lightbulb,
  PiggyBank,
} from "lucide-react";
import Link from "next/link";
import { buildAnalyticsReport, type AnalyticsPeriod, type CategoryTrend } from "@/lib/analytics";
import { getBudgets, getTransactions } from "@/lib/supabase";
import { translateCategory } from "@/lib/utils";

const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const txDate = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
});

function deltaLabel(item: CategoryTrend): { text: string; tone: "good" | "bad" | "neutral" | "warn" } {
  if (item.isNew) return { text: "New", tone: "warn" };
  if (item.deltaPercent === null || item.deltaAmount === 0) return { text: "0%", tone: "neutral" };
  const sign = item.deltaPercent > 0 ? "+" : "−";
  return {
    text: `${sign}${Math.abs(item.deltaPercent)}%`,
    tone: item.deltaPercent > 0 ? "bad" : "good",
  };
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const requestedPeriod = (await searchParams).period;
  const period: AnalyticsPeriod =
    requestedPeriod === "week" || requestedPeriod === "year" ? requestedPeriod : "month";

  const [transactions, budgets] = await Promise.all([getTransactions(), getBudgets()]);
  const report = buildAnalyticsReport(transactions, budgets, period);
  const maxCategoryAmount = Math.max(...report.categories.map((c) => c.amount), 1);
  const maxRhythmAvg = Math.max(...report.rhythm.days.map((d) => d.average), 1);

  const savingsDisplay =
    report.current.savingsRate !== null ? `${report.current.savingsRate}%` : "—";
  const savingsTone =
    report.current.savingsRate === null
      ? ""
      : report.current.savingsRate >= 20
        ? "positive"
        : report.current.savingsRate < 0
          ? "negative"
          : "";

  const paceDeltaTone =
    report.pace.previousDailyAverage === 0
      ? "neutral"
      : report.deltas.dailyAveragePercent <= 0
        ? "good"
        : report.deltas.dailyAveragePercent <= 15
          ? "warn"
          : "bad";

  const comparisonRows = [
    { label: "Expense", current: report.current.expense, previous: report.previous.expense },
    { label: "Income", current: report.current.income, previous: report.previous.income },
    { label: "Net", current: report.current.net, previous: report.previous.net },
  ] as const;

  return (
    <main className="shell">
      <section className="page-heading">
        <div>
          <span>Expanse</span>
          <h1>Analytics</h1>
        </div>
        <p>Your spending at a glance</p>
      </section>

      <section className="period-filter" aria-label="Analytics period">
        <div className="period-range">
          <i>
            <CalendarDays />
          </i>
          <div>
            <span>This {report.periodName}</span>
            <strong>{report.rangeLabel}</strong>
          </div>
        </div>
        <nav>
          {(["week", "month", "year"] as const).map((value) => (
            <Link
              className={period === value ? "active" : ""}
              href={`/analytics?period=${value}`}
              key={value}
            >
              {value}
            </Link>
          ))}
        </nav>
      </section>

      <div className="analytics-stack">
        {/* 1. 4 Key Metrics */}
        <section className="analytics-kpi-grid" aria-label="Key metrics">
          <article className="card analytics-kpi-card">
            <div className="analytics-kpi-head">
              <span>Saved</span>
              <i>
                <PiggyBank />
              </i>
            </div>
            <strong className={savingsTone}>{savingsDisplay}</strong>
            <div className="analytics-kpi-foot">
              <span>
                {report.current.income > 0 ? currency.format(report.current.net) : "No income yet"}
              </span>
            </div>
          </article>

          <article className="card analytics-kpi-card">
            <div className="analytics-kpi-head">
              <span>Daily avg</span>
              <i>
                <Gauge />
              </i>
            </div>
            <strong>{currency.format(report.pace.dailyAverage)}</strong>
            <div className="analytics-kpi-foot">
              <span>{report.elapsedDays}d elapsed</span>
              {report.pace.previousDailyAverage > 0 && (
                <em className={`analytics-delta ${paceDeltaTone}`}>
                  {report.deltas.dailyAveragePercent > 0 ? "+" : ""}
                  {report.deltas.dailyAveragePercent}%
                </em>
              )}
            </div>
          </article>

          <article className="card analytics-kpi-card">
            <div className="analytics-kpi-head">
              <span>Est. {report.periodName}</span>
              <i>
                <Activity />
              </i>
            </div>
            <strong>{currency.format(report.pace.projectedTotal)}</strong>
            <div className="analytics-kpi-foot">
              <span>
                {report.period === "month" && report.monthlyBudget.overall
                  ? `Cap ${currency.format(report.monthlyBudget.overall.limit)}`
                  : `${report.totalDays}d cycle`}
              </span>
            </div>
          </article>

          <article className="card analytics-kpi-card">
            <div className="analytics-kpi-head">
              <span>No-spend days</span>
              <i>
                <CalendarCheck />
              </i>
            </div>
            <strong>
              {report.pace.noSpendDays} / {report.elapsedDays}
            </strong>
            <div className="analytics-kpi-foot">
              <span>{report.current.expenseCount} buys</span>
            </div>
          </article>
        </section>

        {/* 2. Highlights Strip */}
        <section className="analytics-insights-section" aria-label="Highlights">
          <div className="analytics-kicker">
            <Lightbulb /> Highlights
          </div>
          <div className="analytics-insights-grid">
            {report.insights.map((item) => (
              <article className={`analytics-insight-card ${item.tone}`} key={item.id}>
                <span className={`analytics-insight-tag ${item.tone}`}>{item.tag}</span>
                <h3>{item.title}</h3>
                <p>{item.detail}</p>
              </article>
            ))}
          </div>
        </section>

        {/* 3. Cash Flow + vs Last Period */}
        <section className="analytics-flow-row">
          <article className="card analytics-flow-card">
            <div className="analytics-card-head">
              <div>
                <span className="analytics-kicker">Cash flow</span>
                <h2>Income vs expense</h2>
              </div>
              <div className="chart-legend">
                <span>
                  <i className="income-dot" />
                  Income
                </span>
                <span>
                  <i className="expense-dot" />
                  Expense
                </span>
              </div>
            </div>

            <div
              className="bars analytics-flow-bars"
              style={{ gridTemplateColumns: `repeat(${report.flow.length}, minmax(0, 1fr))` }}
            >
              {report.flow.map((bucket, index) => (
                <div className="bar-group" key={`${bucket.label}-${index}`}>
                  <span className="chart-tooltip">
                    <b>{bucket.label}</b>
                    <small>
                      <i className="income-dot" />
                      Income <strong>{currency.format(bucket.income)}</strong>
                    </small>
                    <small>
                      <i className="expense-dot" />
                      Expense <strong>{currency.format(bucket.expense)}</strong>
                    </small>
                    <small>
                      <i className="income-dot" />
                      Net <strong>{currency.format(bucket.net)}</strong>
                    </small>
                  </span>
                  <i
                    className="income-bar"
                    style={{
                      height: `${Math.max((bucket.income / report.maxFlow) * 100, bucket.income ? 6 : 0)}%`,
                    }}
                  />
                  <i
                    className="expense-bar"
                    style={{
                      height: `${Math.max((bucket.expense / report.maxFlow) * 100, bucket.expense ? 6 : 0)}%`,
                    }}
                  />
                </div>
              ))}
            </div>

            <div
              className="analytics-flow-days"
              style={{ gridTemplateColumns: `repeat(${report.flow.length}, minmax(0, 1fr))` }}
            >
              {report.flow.map((bucket, index) => (
                <span key={`${bucket.label}-${index}`}>{bucket.label}</span>
              ))}
            </div>
          </article>

          <article className="analytics-compare-card">
            <span>vs last {report.periodName}</span>
            <h2>
              {report.deltas.expensePercent > 0 ? "+" : ""}
              {report.deltas.expensePercent}%
            </h2>
            <p>
              {report.deltas.expensePercent <= 0 ? <ArrowDownRight /> : <ArrowUpRight />}{" "}
              {report.previousRangeLabel}
            </p>
            <dl className="analytics-compare-list">
              {comparisonRows.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>
                    {currency.format(row.current)}
                    <small style={{ display: "block", fontWeight: 500, opacity: 0.68 }}>
                      prev {currency.format(row.previous)}
                    </small>
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        </section>

        {/* 4. Top Categories + Top 5 Expenses */}
        <section className="analytics-categories-row">
          <article className="card">
            <div className="analytics-card-head">
              <div>
                <span className="analytics-kicker">Categories</span>
                <h2>Top spending</h2>
              </div>
              <span className="analytics-delta neutral">{report.categories.length} total</span>
            </div>

            {report.categories.length > 0 ? (
              <div className="analytics-cat-list">
                {report.categories.slice(0, 7).map((item) => {
                  const delta = deltaLabel(item);
                  return (
                    <Link
                      className="analytics-cat-row"
                      href={{
                        pathname: "/transactions",
                        query: {
                          category: item.category,
                          from: report.fromDate,
                          to: report.toDate,
                        },
                      }}
                      key={item.category}
                    >
                      <div className="analytics-cat-top">
                        <div className="analytics-cat-name">
                          <b>{translateCategory(item.category)}</b>
                          <small>{item.share}%</small>
                        </div>
                        <div className="analytics-cat-figures">
                          <em className={`analytics-delta ${delta.tone}`}>{delta.text}</em>
                          <strong>{currency.format(item.amount)}</strong>
                        </div>
                      </div>
                      <div className="analytics-cat-bar" aria-hidden="true">
                        <i style={{ width: `${Math.round((item.amount / maxCategoryAmount) * 100)}%` }} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="category-empty">No expenses this {report.periodName}.</p>
            )}
          </article>

          <article className="card">
            <div className="analytics-card-head">
              <div>
                <span className="analytics-kicker">Biggest buys</span>
                <h2>Top 5 expenses</h2>
              </div>
              <Link
                className="analytics-pill-link"
                href={{ pathname: "/transactions", query: { from: report.fromDate, to: report.toDate } }}
              >
                All <ArrowUpRight />
              </Link>
            </div>

            {report.topExpenses.length > 0 ? (
              <div className="analytics-top-list">
                {report.topExpenses.map((tx) => (
                  <Link
                    className="analytics-top-item"
                    href={{
                      pathname: "/transactions",
                      query: {
                        category: tx.kategori,
                        from: report.fromDate,
                        to: report.toDate,
                      },
                    }}
                    key={tx.id}
                  >
                    <span className="round-icon">
                      <CreditCard />
                    </span>
                    <div className="analytics-top-meta">
                      <b>{tx.item}</b>
                      <small>
                        {txDate.format(new Date(tx.created_at))} · {translateCategory(tx.kategori)}
                      </small>
                    </div>
                    <strong>− {currency.format(tx.nominal)}</strong>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="category-empty">No expenses this {report.periodName}.</p>
            )}
          </article>
        </section>

        {/* 5. Habits: By Day + Purchase Size */}
        <section className="analytics-behavior-row">
          <article className="card">
            <div className="analytics-card-head">
              <div>
                <span className="analytics-kicker">By day</span>
                <h2>Weekday vs weekend</h2>
              </div>
              {report.rhythm.peakDay && (
                <span className="analytics-delta neutral">Peak: {report.rhythm.peakDay.label}</span>
              )}
            </div>

            <div className="analytics-rhythm-bars">
              {report.rhythm.days.map((day) => {
                const isPeak = report.rhythm.peakDay?.dayIndex === day.dayIndex && day.average > 0;
                const heightPct = day.average > 0 ? Math.max(8, Math.round((day.average / maxRhythmAvg) * 100)) : 0;
                return (
                  <div
                    className={`analytics-rhythm-col${day.isWeekend ? " weekend" : ""}${isPeak ? " peak" : ""}`}
                    key={day.label}
                    title={`${day.label}: ${currency.format(day.average)}/day (${day.count} buys)`}
                  >
                    <span>
                      <i style={{ height: `${heightPct}%` }} />
                    </span>
                    <small>{day.label}</small>
                  </div>
                );
              })}
            </div>

            <div className="analytics-rhythm-stats">
              <div>
                <span>Weekday avg</span>
                <b>{currency.format(report.rhythm.weekdayAvg)}</b>
              </div>
              <div>
                <span>Weekend avg</span>
                <b>{currency.format(report.rhythm.weekendAvg)}</b>
              </div>
            </div>
          </article>

          <article className="card">
            <div className="analytics-card-head">
              <div>
                <span className="analytics-kicker">Purchase size</span>
                <h2>Small vs large</h2>
              </div>
              <span className="analytics-delta neutral">{report.current.expenseCount} buys</span>
            </div>

            <div className="analytics-tier-bar" aria-hidden="true">
              {report.ticketTiers.map((tier) => (
                <i className={tier.id} key={tier.id} style={{ width: `${tier.share}%` }} />
              ))}
            </div>

            <div className="analytics-tier-list">
              {report.ticketTiers.map((tier) => (
                <div className="analytics-tier-row" key={tier.id}>
                  <span className={`analytics-tier-dot ${tier.id}`} />
                  <div>
                    <b>
                      {tier.label} ({tier.rangeLabel})
                    </b>
                    <small>{tier.count} buys</small>
                  </div>
                  <div className="analytics-tier-values">
                    <strong>{currency.format(tier.total)}</strong>
                    <span>{tier.share}%</span>
                  </div>
                </div>
              ))}
            </div>
          </article>
        </section>
      </div>
    </main>
  );
}
