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
  ShieldCheck,
  Target,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { AppHeader } from "@/app/components/AppHeader";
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

  const expenseDeltaTone =
    report.previous.expense === 0 && report.current.expense === 0
      ? "neutral"
      : report.deltas.expensePercent <= 0
        ? "good"
        : report.deltas.expensePercent <= 15
          ? "warn"
          : "bad";

  const paceDeltaTone =
    report.pace.previousDailyAverage === 0
      ? "neutral"
      : report.deltas.dailyAveragePercent <= 0
        ? "good"
        : report.deltas.dailyAveragePercent <= 15
          ? "warn"
          : "bad";

  const comparisonRows = [
    {
      label: "Expense",
      sub: `${report.current.expenseCount} transactions`,
      current: report.current.expense,
      previous: report.previous.expense,
    },
    {
      label: "Income",
      sub: "Total inflow",
      current: report.current.income,
      previous: report.previous.income,
    },
    {
      label: "Net balance",
      sub: "Income − Expense",
      current: report.current.net,
      previous: report.previous.net,
    },
  ] as const;

  const hasBudgetSetup = Boolean(
    report.monthlyBudget.overall || report.monthlyBudget.categories.length > 0,
  );
  const periodLabel = report.periodName[0].toUpperCase() + report.periodName.slice(1);

  return (
    <main className="shell">
      <AppHeader active="analytics" />

      <section className="page-heading">
        <div>
          <span>Expanse</span>
          <h1>Analytics</h1>
        </div>
        <p>Structured insights, spending pace &amp; financial health</p>
      </section>

      <section className="period-filter" aria-label="Analytics period">
        <div className="period-range">
          <i>
            <CalendarDays />
          </i>
          <div>
            <span>This {report.periodName} · WIB</span>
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
        {/* 1. Financial Health + 4 Key Metrics */}
        <section className="analytics-hero-row">
          <article className="analytics-health">
            <div className="analytics-health-top">
              <div>
                <span>Financial health</span>
                <h2>Health score</h2>
              </div>
              <em className={`analytics-grade-pill ${report.health.tone}`}>
                {report.health.grade}
              </em>
            </div>

            <div className="analytics-health-score">
              <strong>{report.health.score}</strong>
              <span>/ 100</span>
            </div>

            <p className="analytics-health-summary">{report.health.summary}</p>

            <div className="analytics-pillars">
              <div className="analytics-pillar">
                <div className="analytics-pillar-label">
                  <span>Savings</span>
                  <b>{report.health.savingsPoints} / 45</b>
                </div>
                <div className="analytics-pillar-track">
                  <i style={{ width: `${Math.round((report.health.savingsPoints / 45) * 100)}%` }} />
                </div>
              </div>
              <div className="analytics-pillar">
                <div className="analytics-pillar-label">
                  <span>Budget</span>
                  <b>{report.health.budgetPoints} / 30</b>
                </div>
                <div className="analytics-pillar-track">
                  <i style={{ width: `${Math.round((report.health.budgetPoints / 30) * 100)}%` }} />
                </div>
              </div>
              <div className="analytics-pillar">
                <div className="analytics-pillar-label">
                  <span>Spending trend</span>
                  <b>{report.health.stabilityPoints} / 25</b>
                </div>
                <div className="analytics-pillar-track">
                  <i style={{ width: `${Math.round((report.health.stabilityPoints / 25) * 100)}%` }} />
                </div>
              </div>
            </div>
          </article>

          <div className="analytics-kpi-grid">
            <article className="card analytics-kpi-card">
              <div className="analytics-kpi-head">
                <span>Savings rate</span>
                <i>
                  <PiggyBank />
                </i>
              </div>
              <strong className={savingsTone}>{savingsDisplay}</strong>
              <div className="analytics-kpi-foot">
                <span>
                  {report.current.income > 0
                    ? `Net ${currency.format(report.current.net)}`
                    : "No income logged yet"}
                </span>
                <em className="analytics-delta neutral">Target ≥ 20%</em>
              </div>
            </article>

            <article className="card analytics-kpi-card">
              <div className="analytics-kpi-head">
                <span>Daily average</span>
                <i>
                  <Gauge />
                </i>
              </div>
              <strong>{currency.format(report.pace.dailyAverage)}</strong>
              <div className="analytics-kpi-foot">
                <span>Across {report.elapsedDays} elapsed days</span>
                <em className={`analytics-delta ${paceDeltaTone}`}>
                  {report.pace.previousDailyAverage > 0
                    ? `${report.deltas.dailyAveragePercent > 0 ? "+" : ""}${report.deltas.dailyAveragePercent}%`
                    : "New baseline"}
                </em>
              </div>
            </article>

            <article className="card analytics-kpi-card">
              <div className="analytics-kpi-head">
                <span>{periodLabel} forecast</span>
                <i>
                  <Activity />
                </i>
              </div>
              <strong>{currency.format(report.pace.projectedTotal)}</strong>
              <div className="analytics-kpi-foot">
                <span>
                  {report.period === "month" && report.monthlyBudget.overall
                    ? `Cap ${currency.format(report.monthlyBudget.overall.limit)}`
                    : `Based on ${report.totalDays}-day pace`}
                </span>
                <em className="analytics-delta neutral">{report.totalDays}d cycle</em>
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
                <span>Avg per buy {currency.format(report.pace.averageTicket)}</span>
                <em className="analytics-delta neutral">{report.current.expenseCount} tx</em>
              </div>
            </article>
          </div>
        </section>

        {/* 2. Key Actionable Insights */}
        <section className="analytics-insights-section" aria-label="Key financial insights">
          <div className="analytics-kicker">
            <Lightbulb /> Key insights &amp; actions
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

        {/* 3. Cash Flow + Period Comparison */}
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
            <span>
              {report.periodName} over {report.periodName}
            </span>
            <h2>
              {report.deltas.expensePercent > 0 ? "+" : ""}
              {report.deltas.expensePercent}%
            </h2>
            <p>
              {report.deltas.expensePercent <= 0 ? <ArrowDownRight /> : <ArrowUpRight />} Expenses vs{" "}
              {report.previousRangeLabel}
            </p>
            <dl className="analytics-compare-list">
              {comparisonRows.map((row) => (
                <div key={row.label}>
                  <dt>
                    {row.label}
                    <small>{row.sub}</small>
                  </dt>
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

        {/* 4. Category Trends + Top 5 Largest Expenses */}
        <section className="analytics-categories-row">
          <article className="card">
            <div className="analytics-card-head">
              <div>
                <span className="analytics-kicker">Category breakdown</span>
                <h2>Where your money goes</h2>
              </div>
              <span className={`analytics-delta ${expenseDeltaTone}`}>
                {report.categories.length} categories
              </span>
            </div>

            {(report.biggestIncrease || report.biggestSaving) && (
              <div className="analytics-movers">
                {report.biggestIncrease && (
                  <div className="analytics-mover-chip">
                    <span>Biggest jump</span>
                    <b>{translateCategory(report.biggestIncrease.category)}</b>
                    <small className="up">
                      +{currency.format(report.biggestIncrease.deltaAmount)} vs last {report.periodName}
                    </small>
                  </div>
                )}
                {report.biggestSaving && (
                  <div className="analytics-mover-chip">
                    <span>Biggest cutback</span>
                    <b>{translateCategory(report.biggestSaving.category)}</b>
                    <small className="down">
                      −{currency.format(Math.abs(report.biggestSaving.deltaAmount))} vs last {report.periodName}
                    </small>
                  </div>
                )}
              </div>
            )}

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
                          <small>
                            {item.count} tx · {item.share}%
                          </small>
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
              <p className="category-empty">No expenses recorded in this {report.periodName}.</p>
            )}
          </article>

          <article className="card">
            <div className="analytics-card-head">
              <div>
                <span className="analytics-kicker">Biggest expenses</span>
                <h2>Top 5 transactions</h2>
              </div>
              <Link
                className="analytics-pill-link"
                href={{ pathname: "/transactions", query: { from: report.fromDate, to: report.toDate } }}
              >
                View all <ArrowUpRight />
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
              <p className="category-empty">No expense transactions in this {report.periodName}.</p>
            )}
          </article>
        </section>

        {/* 5. Behavior: Weekly Rhythm & Purchase Size Tiers */}
        <section className="analytics-behavior-row">
          <article className="card">
            <div className="analytics-card-head">
              <div>
                <span className="analytics-kicker">Spending rhythm</span>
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
                    title={`${day.label}: avg ${currency.format(day.average)}/day (${day.count} tx)`}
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
              <div>
                <span>Highest day</span>
                <b>
                  {report.rhythm.peakDay && report.rhythm.peakDay.average > 0
                    ? `${report.rhythm.peakDay.label} (${currency.format(report.rhythm.peakDay.average)})`
                    : "—"}
                </b>
              </div>
            </div>
          </article>

          <article className="card">
            <div className="analytics-card-head">
              <div>
                <span className="analytics-kicker">Purchase sizes</span>
                <h2>Small vs large buys</h2>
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
                    <small>{tier.count} transactions</small>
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

        {/* 6. Monthly Budget Alignment + All-Time Net Summary */}
        <section className="analytics-footer-row">
          <article className="card">
            <div className="analytics-card-head">
              <div>
                <span className="analytics-kicker">
                  <Target /> Monthly budget alignment
                </span>
                <h2>{report.monthlyBudget.monthLabel}</h2>
              </div>
              <Link className="analytics-pill-link" href="/budget">
                Manage <ArrowUpRight />
              </Link>
            </div>

            {hasBudgetSetup ? (
              <div className="analytics-budget-box">
                {report.monthlyBudget.overall ? (
                  <>
                    <div className="analytics-budget-top">
                      <strong>{currency.format(report.monthlyBudget.overall.spent)}</strong>
                      <span>
                        of {currency.format(report.monthlyBudget.overall.limit)} (
                        {report.monthlyBudget.overall.percent}%)
                      </span>
                    </div>
                    <div className="analytics-budget-track" aria-hidden="true">
                      <i
                        className={report.monthlyBudget.overall.status}
                        style={{ width: `${Math.min(report.monthlyBudget.overall.percent, 100)}%` }}
                      />
                    </div>
                    <div className="analytics-budget-meta">
                      <span>
                        {report.monthlyBudget.overall.remaining >= 0
                          ? `Safe ~${currency.format(report.monthlyBudget.safeDailySpend ?? 0)}/day (${report.monthlyBudget.remainingDays}d left)`
                          : `Over by ${currency.format(Math.abs(report.monthlyBudget.overall.remaining))}`}
                      </span>
                      <b className={report.monthlyBudget.alerts.length ? "alert" : ""}>
                        {report.monthlyBudget.alerts.length} budget alert
                        {report.monthlyBudget.alerts.length === 1 ? "" : "s"}
                      </b>
                    </div>
                  </>
                ) : (
                  <div className="analytics-budget-meta">
                    <span>{report.monthlyBudget.categories.length} category limits active</span>
                    <b className={report.monthlyBudget.alerts.length ? "alert" : ""}>
                      {report.monthlyBudget.alerts.length} alert
                      {report.monthlyBudget.alerts.length === 1 ? "" : "s"}
                    </b>
                  </div>
                )}
              </div>
            ) : (
              <div className="analytics-budget-box">
                <span style={{ color: "var(--muted)", fontSize: "13px", lineHeight: 1.5 }}>
                  No monthly budget limits set yet. Set an overall cap or category budgets to track adherence here.
                </span>
              </div>
            )}
          </article>

          <article className="card">
            <div className="analytics-card-head">
              <div>
                <span className="analytics-kicker">
                  <ShieldCheck /> All-time summary
                </span>
                <h2>All-time totals</h2>
              </div>
              <Wallet size={18} style={{ color: "var(--lime)" }} />
            </div>

            <div className="analytics-alltime-rows">
              <div className="analytics-alltime-row">
                <span>All-time income</span>
                <strong className="income">{currency.format(report.allTime.income)}</strong>
              </div>
              <div className="analytics-alltime-row">
                <span>All-time expense</span>
                <strong className="expense">{currency.format(report.allTime.expense)}</strong>
              </div>
              <div className="analytics-alltime-row">
                <span>All-time net balance</span>
                <strong>{currency.format(report.allTime.net)}</strong>
              </div>
            </div>
          </article>
        </section>
      </div>
    </main>
  );
}
