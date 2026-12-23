import "./dashboard.css";
import { CalendarDays, ChevronLeft, ChevronRight, Gauge, TrendingUp } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DailyTrendCalendar, type DailyTrendCell } from "@/app/components/DailyTrendCalendar";
import { DashboardDonut } from "@/app/components/DashboardDonut";
import { MoveToWealthButton } from "@/app/components/MoveToWealthButton";
import { SpendingTrendChart, type SpendingTrendPoint } from "@/app/components/SpendingTrendChart";
import { buildFlowBuckets, getPeriodWindow, type AnalyticsPeriod } from "@/lib/analytics";
import { getCategoryIcon } from "@/lib/category-icon";
import { getTransactions, getWealthAccounts } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/supabase-auth";
import { formatCurrency, translateCategory } from "@/lib/utils";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const LONG_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;
const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const dateLabel = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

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

function wibDateKey(ms: number): string {
  const d = new Date(ms + WIB_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const MONTH_PARAM_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const YEAR_PARAM_RE = /^(\d{4})$/;

function shiftMonthKey(year: number, month: number, delta: number): string {
  const d = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; month?: string; year?: string }>;
}) {
  const params = await searchParams;
  const requestedPeriod = params.period;
  const period: AnalyticsPeriod =
    requestedPeriod === "week" || requestedPeriod === "year" ? requestedPeriod : "month";

  const [user, allTransactions, wealthAccounts] = await Promise.all([
    getCurrentUser(),
    getTransactions(),
    getWealthAccounts(),
  ]);
  if (!user) redirect("/login");

  const now = new Date();
  const currentMonthWindow = getPeriodWindow("month", now);
  const currentYear = currentMonthWindow.year;
  const currentMonthKey = `${currentMonthWindow.year}-${String(currentMonthWindow.month).padStart(2, "0")}`;

  // Resolve selected month/year anchor (capped at current WIB month/year)
  let anchor = now;
  let isCurrentMonthSelected = true;
  let selectedYear = currentYear;
  let selectedMonthKey = currentMonthKey;

  if (period === "month" && params.month && MONTH_PARAM_RE.test(params.month)) {
    const [, yStr, mStr] = MONTH_PARAM_RE.exec(params.month)!;
    const reqKey = `${yStr}-${mStr}`;
    if (reqKey < currentMonthKey) {
      const y = Number(yStr);
      const m = Number(mStr);
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      anchor = new Date(`${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}T12:00:00+07:00`);
      isCurrentMonthSelected = false;
      selectedMonthKey = reqKey;
    }
  } else if (period === "year" && params.year && YEAR_PARAM_RE.test(params.year)) {
    const reqYear = Number(params.year);
    if (reqYear >= 2020 && reqYear < currentYear) {
      anchor = new Date(`${reqYear}-12-31T12:00:00+07:00`);
      selectedYear = reqYear;
    }
  }

  const name = String(
    user.user_metadata.full_name ?? user.user_metadata.name ?? user.email?.split("@")[0] ?? "User",
  ).split(" ")[0];

  const window = getPeriodWindow(period, anchor);
  const parsed = allTransactions
    .map((tx) => ({ tx, ms: Date.parse(tx.created_at) }))
    .filter(({ ms }) => Number.isFinite(ms));

  const currentRows = parsed.filter(({ ms }) => ms >= window.startMs && ms < window.endMs);
  const previousRows = parsed.filter(({ ms }) => ms >= window.previousStartMs && ms < window.previousEndMs);
  const transactions = currentRows.map(({ tx }) => tx);

  // Prev / Next navigation links for month & year
  const prevMonthKey = shiftMonthKey(window.year, window.month, -1);
  const nextMonthKey = shiftMonthKey(window.year, window.month, 1);
  const canGoNextMonth = !isCurrentMonthSelected && nextMonthKey <= currentMonthKey;
  const canGoNextYear = selectedYear < currentYear;
  const shortRangeChipLabel =
    period === "month"
      ? `${SHORT_MONTHS[window.month - 1]} '${String(window.year).slice(-2)}`
      : window.rangeLabel;

  // Total Balance (All-time + manual adjustment from Account settings)
  const totalIncome = allTransactions
    .filter((tx) => tx.jenis === "pemasukan")
    .reduce((sum, tx) => sum + tx.nominal, 0);
  const totalExpense = allTransactions
    .filter((tx) => tx.jenis === "pengeluaran")
    .reduce((sum, tx) => sum + tx.nominal, 0);
  const balanceOffset =
    typeof user.user_metadata.balance_offset === "number" &&
    Number.isFinite(user.user_metadata.balance_offset)
      ? Math.round(user.user_metadata.balance_offset)
      : 0;
  const totalBalance = totalIncome - totalExpense + balanceOffset;
  const totalBalanceChange = totalIncome ? Math.round((totalBalance / totalIncome) * 100) : 0;

  // Period Totals & Cash Flow
  const income = transactions
    .filter((tx) => tx.jenis === "pemasukan")
    .reduce((sum, tx) => sum + tx.nominal, 0);
  const expense = transactions
    .filter((tx) => tx.jenis === "pengeluaran")
    .reduce((sum, tx) => sum + tx.nominal, 0);
  const balance = income - expense;
  const dailyAvgExpense = Math.round(expense / Math.max(1, window.elapsedDays));

  const cashflow = buildFlowBuckets(period, window, currentRows);
  const bucketCount = cashflow.length;
  const maxCashflow = Math.max(...cashflow.flatMap((b) => [b.income, b.expense]), 1);

  // Categories for Donut
  const categories = [
    ...transactions
      .filter((tx) => tx.jenis === "pengeluaran")
      .reduce((map, tx) => map.set(tx.kategori, (map.get(tx.kategori) ?? 0) + tx.nominal), new Map<string, number>()),
  ].sort((a, b) => b[1] - a[1]);

  // Daily Calendar Heatmap (matches selected WIB month in monthly view, or current WIB month otherwise)
  const monthWindow = period === "month" ? window : currentMonthWindow;
  const isHeatmapCurrentMonth =
    monthWindow.year === currentMonthWindow.year && monthWindow.month === currentMonthWindow.month;
  const monthExpenseByDay = new Map<string, number>();
  const monthDayMeta = new Map<string, { count: number; categories: Map<string, number> }>();
  for (const { tx, ms } of parsed) {
    if (tx.jenis !== "pengeluaran") continue;
    if (ms >= monthWindow.startMs && ms < monthWindow.endMs) {
      const key = wibDateKey(ms);
      monthExpenseByDay.set(key, (monthExpenseByDay.get(key) ?? 0) + tx.nominal);
      const meta = monthDayMeta.get(key) ?? { count: 0, categories: new Map<string, number>() };
      meta.count += 1;
      meta.categories.set(tx.kategori, (meta.categories.get(tx.kategori) ?? 0) + tx.nominal);
      monthDayMeta.set(key, meta);
    }
  }
  const todayWibKey = wibDateKey(now.getTime());
  const todayDayNum = isHeatmapCurrentMonth ? currentMonthWindow.elapsedDays : monthWindow.daysInMonth;
  const firstDayOfMonthWib = new Date(monthWindow.startMs + WIB_OFFSET_MS).getUTCDay();
  const leadingEmptyDays = (firstDayOfMonthWib + 6) % 7; // Mon = 0 .. Sun = 6
  const maxDaySpend = Math.max(...monthExpenseByDay.values(), 1);
  const monthShortName = SHORT_MONTHS[monthWindow.month - 1];
  const monthDailyAvg = Math.round(
    [...monthExpenseByDay.values()].reduce((s, v) => s + v, 0) / Math.max(1, todayDayNum),
  );

  const calendarCells: DailyTrendCell[] = Array.from(
    { length: leadingEmptyDays + monthWindow.daysInMonth },
    (_, idx) => {
      if (idx < leadingEmptyDays) return { empty: true as const, key: `empty-${idx}` };
      const day = idx - leadingEmptyDays + 1;
      const key = `${monthWindow.year}-${String(monthWindow.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const amount = monthExpenseByDay.get(key) ?? 0;
      const meta = monthDayMeta.get(key);
      const count = meta?.count ?? 0;
      const topCategory = meta
        ? [...meta.categories.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
        : null;
      const weekday = SHORT_WEEKDAYS[new Date(Date.UTC(monthWindow.year, monthWindow.month - 1, day)).getUTCDay()];
      const fullLabel = `${weekday}, ${day} ${monthShortName}`;
      const isFuture = isHeatmapCurrentMonth && day > todayDayNum;
      const isToday = isHeatmapCurrentMonth && key === todayWibKey;
      const ratio = amount > 0 ? amount / maxDaySpend : 0;
      const level =
        amount === 0 ? 0 : ratio <= 0.25 ? 1 : ratio <= 0.5 ? 2 : ratio <= 0.78 ? 3 : 4;
      return {
        empty: false as const,
        key,
        label: String(day),
        fullLabel,
        fromDate: key,
        toDate: key,
        amount,
        count,
        topCategory,
        isFuture,
        isToday,
        level,
      };
    },
  );

  // Yearly Monthly Heatmap (12 clickable months when period === "year")
  const isSelectedYearCurrent = selectedYear === currentYear;
  const yearExpenseByMonth = new Map<number, number>();
  const yearMonthMeta = new Map<number, { count: number; categories: Map<string, number> }>();
  if (period === "year") {
    for (const { tx, ms } of currentRows) {
      if (tx.jenis !== "pengeluaran") continue;
      const m = new Date(ms + WIB_OFFSET_MS).getUTCMonth() + 1;
      yearExpenseByMonth.set(m, (yearExpenseByMonth.get(m) ?? 0) + tx.nominal);
      const meta = yearMonthMeta.get(m) ?? { count: 0, categories: new Map<string, number>() };
      meta.count += 1;
      meta.categories.set(tx.kategori, (meta.categories.get(tx.kategori) ?? 0) + tx.nominal);
      yearMonthMeta.set(m, meta);
    }
  }
  const maxMonthSpend = Math.max(...yearExpenseByMonth.values(), 1);
  const elapsedMonthsInYear = isSelectedYearCurrent ? currentMonthWindow.month : 12;
  const yearMonthlyAvg = Math.round(
    [...yearExpenseByMonth.values()].reduce((s, v) => s + v, 0) / Math.max(1, elapsedMonthsInYear),
  );
  const yearMonthCells: DailyTrendCell[] = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const mStr = String(m).padStart(2, "0");
    const lastDay = new Date(Date.UTC(selectedYear, m, 0)).getUTCDate();
    const key = `${selectedYear}-${mStr}`;
    const amount = yearExpenseByMonth.get(m) ?? 0;
    const meta = yearMonthMeta.get(m);
    const count = meta?.count ?? 0;
    const topCategory = meta
      ? [...meta.categories.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
      : null;
    const isFuture = isSelectedYearCurrent && m > currentMonthWindow.month;
    const isToday = isSelectedYearCurrent && m === currentMonthWindow.month;
    const ratio = amount > 0 ? amount / maxMonthSpend : 0;
    const level =
      amount === 0 ? 0 : ratio <= 0.25 ? 1 : ratio <= 0.5 ? 2 : ratio <= 0.78 ? 3 : 4;
    return {
      empty: false as const,
      key,
      label: SHORT_MONTHS[idx],
      fullLabel: `${LONG_MONTHS[idx]} ${selectedYear}`,
      fromDate: `${selectedYear}-${mStr}-01`,
      toDate: `${selectedYear}-${mStr}-${String(lastDay).padStart(2, "0")}`,
      amount,
      count,
      topCategory,
      isFuture,
      isToday,
      level,
    };
  });

  // Spending Trend Line Series (Current vs Previous Period)
  const prevMonthDate = new Date(Date.UTC(monthWindow.year, monthWindow.month - 2, 1));
  const prevMonthShort = SHORT_MONTHS[prevMonthDate.getUTCMonth()];
  let trendData: SpendingTrendPoint[] = [];
  let trendCurrentLabel: string = monthShortName;
  let trendPrevLabel: string = prevMonthShort;
  let trendStartLabel = `1 ${monthShortName}`;
  let trendEndLabel = `${monthWindow.daysInMonth} ${monthShortName}`;
  let trendSubtitle = "Daily, compared with last month";

  if (period === "week") {
    trendCurrentLabel = "This week";
    trendPrevLabel = "Last week";
    trendSubtitle = "Daily, compared with last week";
    trendData = Array.from({ length: 7 }, (_, i) => {
      const cStart = window.startMs + i * DAY_MS;
      const pStart = window.previousStartMs + i * DAY_MS;
      const curAmt = currentRows
        .filter((r) => r.tx.jenis === "pengeluaran" && r.ms >= cStart && r.ms < cStart + DAY_MS)
        .reduce((s, r) => s + r.tx.nominal, 0);
      const prevAmt = previousRows
        .filter((r) => r.tx.jenis === "pengeluaran" && r.ms >= pStart && r.ms < pStart + DAY_MS)
        .reduce((s, r) => s + r.tx.nominal, 0);
      const lbl = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Jakarta",
        day: "numeric",
        month: "short",
      }).format(new Date(cStart));
      return { label: lbl, current: curAmt, previous: prevAmt };
    });
    trendStartLabel = trendData[0]?.label ?? "";
    trendEndLabel = trendData[6]?.label ?? "";
  } else if (period === "year") {
    trendCurrentLabel = String(window.year);
    trendPrevLabel = String(window.year - 1);
    trendSubtitle = "Monthly, compared with last year";
    trendStartLabel = `Jan ${window.year}`;
    trendEndLabel = `Dec ${window.year}`;
    const isCurrentYearSelected = window.year === currentYear;
    trendData = Array.from({ length: 12 }, (_, i) => {
      const cStart = Date.UTC(window.year, i, 1) - WIB_OFFSET_MS;
      const cEnd = Date.UTC(window.year, i + 1, 1) - WIB_OFFSET_MS;
      const pStart = Date.UTC(window.year - 1, i, 1) - WIB_OFFSET_MS;
      const pEnd = Date.UTC(window.year - 1, i + 1, 1) - WIB_OFFSET_MS;
      const curAmt =
        !isCurrentYearSelected || i + 1 <= currentMonthWindow.month
          ? currentRows
              .filter((r) => r.tx.jenis === "pengeluaran" && r.ms >= cStart && r.ms < cEnd)
              .reduce((s, r) => s + r.tx.nominal, 0)
          : null;
      const prevAmt = previousRows
        .filter((r) => r.tx.jenis === "pengeluaran" && r.ms >= pStart && r.ms < pEnd)
        .reduce((s, r) => s + r.tx.nominal, 0);
      return { label: SHORT_MONTHS[i], current: curAmt, previous: prevAmt };
    });
  } else {
    const prevDays = window.previousTotalDays;
    trendData = Array.from({ length: window.daysInMonth }, (_, i) => {
      const day = i + 1;
      const cKey = `${window.year}-${String(window.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const pStart = window.previousStartMs + i * DAY_MS;
      const prevAmt =
        day <= prevDays
          ? previousRows
              .filter((r) => r.tx.jenis === "pengeluaran" && r.ms >= pStart && r.ms < pStart + DAY_MS)
              .reduce((s, r) => s + r.tx.nominal, 0)
          : 0;
      return {
        label: `${day} ${monthShortName}`,
        current: day <= todayDayNum ? (monthExpenseByDay.get(cKey) ?? 0) : null,
        previous: prevAmt,
      };
    });
  }

  // Top Places (grouped by transaction title)
  const placeMap = new Map<string, { label: string; count: number; total: number }>();
  for (const tx of transactions) {
    if (tx.jenis !== "pengeluaran") continue;
    const key = tx.item.trim().toLowerCase();
    const existing = placeMap.get(key) ?? { label: tx.item.trim(), count: 0, total: 0 };
    existing.count += 1;
    existing.total += tx.nominal;
    placeMap.set(key, existing);
  }
  const topPlaces = [...placeMap.values()].sort((a, b) => b.total - a.total).slice(0, 5);

  // Biggest Single Expenses
  const biggestExpenses = transactions
    .filter((tx) => tx.jenis === "pengeluaran")
    .sort((a, b) => b.nominal - a.nominal)
    .slice(0, 5);

  const periodLabel = period[0].toUpperCase() + period.slice(1);

  return (
    <main className="shell dash-page">
      <header className="dash-header" id="dashboard">
        <h1>
          Hello, <span>{name}</span>
        </h1>

        <div className="dash-header-controls">
          <Link className="dash-pill-btn" href="/budget">
            <Gauge />
            <span>Budgets</span>
          </Link>

          <nav className="dash-period-seg" aria-label="Dashboard period">
            {(["week", "month", "year"] as const).map((value) => (
              <Link
                key={value}
                href={`/?period=${value}`}
                className={period === value ? "active" : ""}
              >
                {value}
              </Link>
            ))}
          </nav>

          {period === "month" ? (
            <div className="dash-range-nav" aria-label="Switch month">
              <Link
                className="dash-range-step"
                href={`/?period=month&month=${prevMonthKey}`}
                aria-label="Previous month"
              >
                <ChevronLeft />
              </Link>
              <span className="dash-range-text">{shortRangeChipLabel}</span>
              {canGoNextMonth ? (
                <Link
                  className="dash-range-step"
                  href={nextMonthKey === currentMonthKey ? "/?period=month" : `/?period=month&month=${nextMonthKey}`}
                  aria-label="Next month"
                >
                  <ChevronRight />
                </Link>
              ) : (
                <span className="dash-range-step disabled" aria-disabled="true">
                  <ChevronRight />
                </span>
              )}
            </div>
          ) : period === "year" ? (
            <div className="dash-range-nav" aria-label="Switch year">
              <Link
                className="dash-range-step"
                href={`/?period=year&year=${selectedYear - 1}`}
                aria-label="Previous year"
              >
                <ChevronLeft />
              </Link>
              <span className="dash-range-text">{shortRangeChipLabel}</span>
              {canGoNextYear ? (
                <Link
                  className="dash-range-step"
                  href={selectedYear + 1 === currentYear ? "/?period=year" : `/?period=year&year=${selectedYear + 1}`}
                  aria-label="Next year"
                >
                  <ChevronRight />
                </Link>
              ) : (
                <span className="dash-range-step disabled" aria-disabled="true">
                  <ChevronRight />
                </span>
              )}
            </div>
          ) : (
            <span className="dash-range-chip">
              <CalendarDays />
              {shortRangeChipLabel}
            </span>
          )}
        </div>
      </header>

      <section className="dash-hero-grid">
        <div className="dash-left-col">
          <div className="dash-kpi-row">
            <div className="dash-kpi-block">
              <span className="dash-kpi-label">Money out</span>
              <strong className="dash-kpi-value">{formatCurrency(expense)}</strong>
              <span className="dash-kpi-sub">avg {formatCompactRp(dailyAvgExpense)}/day</span>
            </div>

            <div className="dash-kpi-block">
              <span className="dash-kpi-label">Total balance</span>
              <strong className="dash-kpi-value">{formatCurrency(totalBalance)}</strong>
              <span className="dash-kpi-sub positive">
                <TrendingUp /> {totalBalanceChange}% of total income
              </span>
              <MoveToWealthButton accounts={wealthAccounts} totalBalance={totalBalance} />
            </div>
          </div>

          {period === "year" ? (
            <DailyTrendCalendar
              key={`year-${selectedYear}`}
              mode="month"
              title="Monthly trend"
              cells={yearMonthCells}
              subtitle={`${selectedYear} · avg ${formatCompactRp(yearMonthlyAvg)}/month`}
            />
          ) : (
            <DailyTrendCalendar
              key={selectedMonthKey}
              mode="day"
              title="Daily trend"
              cells={calendarCells}
              subtitle={`${monthShortName} ${monthWindow.year} · avg ${formatCompactRp(monthDailyAvg)}/day`}
            />
          )}

          <SpendingTrendChart
            data={trendData}
            currentLabel={trendCurrentLabel}
            previousLabel={trendPrevLabel}
            startLabel={trendStartLabel}
            endLabel={trendEndLabel}
            subtitle={trendSubtitle}
          />

          <article className="card cashflow-card dash-cashflow-card" id="analytics">
            <div className="card-title">
              <h2>Cash flow</h2>
            </div>
            <div className="cashflow-total">
              <span>{periodLabel} net flow</span>
              <strong>{formatCurrency(balance)}</strong>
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
            <div className="bars" style={{ gridTemplateColumns: `repeat(${bucketCount},minmax(0,1fr))` }}>
              {cashflow.map(({ label, income: bucketIncome, expense: bucketExpense }, index) => (
                <div className="bar-group" key={`${label}-${index}`}>
                  <span className="chart-tooltip">
                    <b>{label}</b>
                    <small>
                      <i className="income-dot" />
                      Income <strong>{formatCurrency(bucketIncome)}</strong>
                    </small>
                    <small>
                      <i className="expense-dot" />
                      Expense <strong>{formatCurrency(bucketExpense)}</strong>
                    </small>
                  </span>
                  <i
                    className="income-bar"
                    style={{ height: `${Math.max((bucketIncome / maxCashflow) * 100, bucketIncome ? 6 : 0)}%` }}
                  />
                  <i
                    className="expense-bar"
                    style={{ height: `${Math.max((bucketExpense / maxCashflow) * 100, bucketExpense ? 6 : 0)}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="days" style={{ gridTemplateColumns: `repeat(${bucketCount},minmax(0,1fr))` }}>
              {cashflow.map(({ label }, index) => (
                <span key={`${label}-${index}`}>{label}</span>
              ))}
            </div>
          </article>

          <section className="dash-bottom-grid">
            <div className="dash-list-section">
              <div className="dash-section-head">
                <h2>Top places</h2>
                <p>Total spent at each, by transaction title</p>
              </div>
              {topPlaces.length > 0 ? (
                <div className="dash-panel-list">
                  {topPlaces.map((place, index) => (
                    <div className="dash-place-row" key={place.label}>
                      <span className="dash-place-rank">{index + 1}</span>
                      <b>{place.label}</b>
                      <span className="dash-place-count">{place.count}×</span>
                      <strong>{formatCurrency(place.total)}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="dash-empty-box">No expenses in this period.</div>
              )}
            </div>

            <div className="dash-list-section">
              <div className="dash-section-head">
                <h2>Biggest expenses</h2>
                <p>The largest single payments</p>
              </div>
              {biggestExpenses.length > 0 ? (
                <div className="dash-panel-list">
                  {biggestExpenses.map((tx) => {
                    const Icon = getCategoryIcon(tx.kategori);
                    return (
                      <div className="dash-expense-row" key={tx.id}>
                        <span className="dash-cat-icon" style={{ background: "var(--soft)", color: "var(--color-text)" }}>
                          <Icon />
                        </span>
                        <div className="dash-expense-meta">
                          <b>{tx.item}</b>
                          <small>
                            {dateLabel.format(new Date(tx.created_at))} · {translateCategory(tx.kategori)}
                          </small>
                        </div>
                        <strong className="dash-expense-amount">− {formatCurrency(tx.nominal)}</strong>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="dash-empty-box">No expenses in this period.</div>
              )}
            </div>
          </section>
        </div>

        <div className="dash-right-col">
          <DashboardDonut
            categories={categories}
            expense={expense}
            elapsedDays={window.elapsedDays}
            from={window.fromDate}
            to={window.toDate}
          />
        </div>
      </section>
    </main>
  );
}
