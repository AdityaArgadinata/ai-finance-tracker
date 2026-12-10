import {
  computeMonthlyBudgetSummary,
  formatRupiah,
  type BudgetRecord,
  type MonthlyBudgetSummary,
} from "./budget";

export type AnalyticsPeriod = "week" | "month" | "year";

export interface AnalyticsTransaction {
  id: number;
  created_at: string;
  jenis: "pemasukan" | "pengeluaran";
  kategori: string;
  item: string;
  nominal: number;
}

export interface FlowBucket {
  label: string;
  income: number;
  expense: number;
  net: number;
}

export interface CategoryTrend {
  category: string;
  amount: number;
  previousAmount: number;
  share: number;
  count: number;
  deltaAmount: number;
  deltaPercent: number | null;
  isNew: boolean;
}

export interface WeekdayPattern {
  dayIndex: number;
  label: string;
  total: number;
  average: number;
  count: number;
  isWeekend: boolean;
}

export interface TicketTier {
  id: "small" | "medium" | "large";
  label: string;
  rangeLabel: string;
  count: number;
  total: number;
  share: number;
}

export interface FinancialHealth {
  score: number;
  grade: "Excellent" | "Good" | "Fair" | "Needs Attention";
  tone: "ok" | "warning" | "exceeded";
  savingsPoints: number;
  budgetPoints: number;
  stabilityPoints: number;
  summary: string;
}

export interface ActionableInsight {
  id: string;
  tone: "positive" | "warning" | "exceeded" | "neutral";
  tag: string;
  title: string;
  detail: string;
}

export interface AnalyticsReport {
  period: AnalyticsPeriod;
  periodName: "week" | "month" | "year";
  fromDate: string;
  toDate: string;
  rangeLabel: string;
  previousRangeLabel: string;
  totalDays: number;
  elapsedDays: number;
  previousTotalDays: number;
  allTime: {
    income: number;
    expense: number;
    net: number;
  };
  current: {
    income: number;
    expense: number;
    net: number;
    savingsRate: number | null;
    txCount: number;
    expenseCount: number;
  };
  previous: {
    income: number;
    expense: number;
    net: number;
    savingsRate: number | null;
  };
  deltas: {
    expensePercent: number;
    incomePercent: number;
    dailyAveragePercent: number;
  };
  pace: {
    dailyAverage: number;
    previousDailyAverage: number;
    projectedTotal: number;
    averageTicket: number;
    activeSpendDays: number;
    noSpendDays: number;
  };
  flow: FlowBucket[];
  maxFlow: number;
  categories: CategoryTrend[];
  biggestIncrease: CategoryTrend | null;
  biggestSaving: CategoryTrend | null;
  topExpenses: AnalyticsTransaction[];
  rhythm: {
    days: WeekdayPattern[];
    weekdayAvg: number;
    weekendAvg: number;
    peakDay: WeekdayPattern | null;
  };
  ticketTiers: TicketTier[];
  monthlyBudget: MonthlyBudgetSummary;
  health: FinancialHealth;
  insights: ActionableInsight[];
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function wibParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  };
}

function wibDayStartUtcMs(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day) - WIB_OFFSET_MS;
}

function formatWibDateInput(utcMs: number): string {
  const shifted = new Date(utcMs + WIB_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function wibWeekdayMon0(utcMs: number): number {
  const day = new Date(utcMs + WIB_OFFSET_MS).getUTCDay();
  return (day + 6) % 7;
}

function formatWibShortDate(utcMs: number, includeYear = false): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
  }).format(new Date(utcMs));
}

function formatPeriodRangeLabel(startMs: number, endExclusiveMs: number, period: AnalyticsPeriod): string {
  if (period === "year") {
    return new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", year: "numeric" }).format(
      new Date(startMs),
    );
  }
  if (period === "month") {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Jakarta",
      month: "short",
      year: "numeric",
    }).format(new Date(startMs));
  }
  const endInclusiveMs = endExclusiveMs - 1;
  const startShifted = new Date(startMs + WIB_OFFSET_MS);
  const endShifted = new Date(endInclusiveMs + WIB_OFFSET_MS);
  const sameMonth =
    startShifted.getUTCMonth() === endShifted.getUTCMonth() &&
    startShifted.getUTCFullYear() === endShifted.getUTCFullYear();
  const startLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    ...(sameMonth ? {} : { month: "short" }),
  }).format(new Date(startMs));
  return `${startLabel}–${formatWibShortDate(endInclusiveMs, true)}`;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

interface PeriodWindow {
  periodName: "week" | "month" | "year";
  startMs: number;
  endMs: number;
  previousStartMs: number;
  previousEndMs: number;
  elapsedEndMs: number;
  fromDate: string;
  toDate: string;
  rangeLabel: string;
  previousRangeLabel: string;
  totalDays: number;
  elapsedDays: number;
  previousTotalDays: number;
  daysInMonth: number;
  year: number;
  month: number;
}

function getPeriodWindow(period: AnalyticsPeriod, now: Date): PeriodWindow {
  const { year, month, day } = wibParts(now);
  const todayEndMs = wibDayStartUtcMs(year, month, day + 1);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  if (period === "week") {
    const startMs = wibDayStartUtcMs(year, month, day - 6);
    const endMs = todayEndMs;
    const previousStartMs = wibDayStartUtcMs(year, month, day - 13);
    const previousEndMs = startMs;
    return {
      periodName: "week",
      startMs,
      endMs,
      previousStartMs,
      previousEndMs,
      elapsedEndMs: endMs,
      fromDate: formatWibDateInput(startMs),
      toDate: formatWibDateInput(endMs - 1),
      rangeLabel: formatPeriodRangeLabel(startMs, endMs, "week"),
      previousRangeLabel: formatPeriodRangeLabel(previousStartMs, previousEndMs, "week"),
      totalDays: 7,
      elapsedDays: 7,
      previousTotalDays: 7,
      daysInMonth,
      year,
      month,
    };
  }

  if (period === "year") {
    const startMs = wibDayStartUtcMs(year, 1, 1);
    const endMs = wibDayStartUtcMs(year + 1, 1, 1);
    const previousStartMs = wibDayStartUtcMs(year - 1, 1, 1);
    const previousEndMs = startMs;
    const totalDays = isLeapYear(year) ? 366 : 365;
    const previousTotalDays = isLeapYear(year - 1) ? 366 : 365;
    const elapsedDays = Math.max(1, Math.min(totalDays, Math.floor((todayEndMs - startMs) / DAY_MS)));
    return {
      periodName: "year",
      startMs,
      endMs,
      previousStartMs,
      previousEndMs,
      elapsedEndMs: Math.min(endMs, todayEndMs),
      fromDate: formatWibDateInput(startMs),
      toDate: formatWibDateInput(endMs - 1),
      rangeLabel: formatPeriodRangeLabel(startMs, endMs, "year"),
      previousRangeLabel: formatPeriodRangeLabel(previousStartMs, previousEndMs, "year"),
      totalDays,
      elapsedDays,
      previousTotalDays,
      daysInMonth,
      year,
      month,
    };
  }

  const startMs = wibDayStartUtcMs(year, month, 1);
  const endMs = wibDayStartUtcMs(year, month + 1, 1);
  const previousStartMs = wibDayStartUtcMs(year, month - 1, 1);
  const previousEndMs = startMs;
  const previousTotalDays = new Date(Date.UTC(year, month - 1, 0)).getUTCDate();
  return {
    periodName: "month",
    startMs,
    endMs,
    previousStartMs,
    previousEndMs,
    elapsedEndMs: Math.min(endMs, todayEndMs),
    fromDate: formatWibDateInput(startMs),
    toDate: formatWibDateInput(endMs - 1),
    rangeLabel: formatPeriodRangeLabel(startMs, endMs, "month"),
    previousRangeLabel: formatPeriodRangeLabel(previousStartMs, previousEndMs, "month"),
    totalDays: daysInMonth,
    elapsedDays: Math.max(1, Math.min(daysInMonth, day)),
    previousTotalDays,
    daysInMonth,
    year,
    month,
  };
}

function percentChange(current: number, previous: number): number {
  if (previous === 0) return current === 0 ? 0 : 100;
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
}

function sumByType(rows: { tx: AnalyticsTransaction; ms: number }[], type: "pemasukan" | "pengeluaran"): number {
  let total = 0;
  for (const row of rows) {
    if (row.tx.jenis === type) total += Number(row.tx.nominal) || 0;
  }
  return total;
}

function buildFlowBuckets(
  period: AnalyticsPeriod,
  window: PeriodWindow,
  currentRows: { tx: AnalyticsTransaction; ms: number }[],
): FlowBucket[] {
  const buckets: FlowBucket[] = [];

  if (period === "week") {
    for (let i = 0; i < 7; i++) {
      const bStart = window.startMs + i * DAY_MS;
      const bEnd = bStart + DAY_MS;
      const rows = currentRows.filter((row) => row.ms >= bStart && row.ms < bEnd);
      const income = sumByType(rows, "pemasukan");
      const expense = sumByType(rows, "pengeluaran");
      const label = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", weekday: "short" }).format(
        new Date(bStart),
      );
      buckets.push({ label, income, expense, net: income - expense });
    }
    return buckets;
  }

  if (period === "year") {
    for (let i = 0; i < 12; i++) {
      const bStart = wibDayStartUtcMs(window.year, i + 1, 1);
      const bEnd = wibDayStartUtcMs(window.year, i + 2, 1);
      const rows = currentRows.filter((row) => row.ms >= bStart && row.ms < bEnd);
      const income = sumByType(rows, "pemasukan");
      const expense = sumByType(rows, "pengeluaran");
      const label = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", month: "short" }).format(
        new Date(bStart),
      );
      buckets.push({ label, income, expense, net: income - expense });
    }
    return buckets;
  }

  for (let i = 0; i < 5; i++) {
    const startDay = i * 7 + 1;
    if (startDay > window.daysInMonth) break;
    const endDay = Math.min((i + 1) * 7, window.daysInMonth);
    const bStart = wibDayStartUtcMs(window.year, window.month, startDay);
    const bEnd = wibDayStartUtcMs(window.year, window.month, endDay + 1);
    const rows = currentRows.filter((row) => row.ms >= bStart && row.ms < bEnd);
    const income = sumByType(rows, "pemasukan");
    const expense = sumByType(rows, "pengeluaran");
    buckets.push({
      label: startDay === endDay ? `${startDay}` : `${startDay}–${endDay}`,
      income,
      expense,
      net: income - expense,
    });
  }
  return buckets;
}

function computeFinancialHealth(params: {
  income: number;
  expense: number;
  previousExpense: number;
  savingsRate: number | null;
  expensePercent: number;
  monthlyBudget: MonthlyBudgetSummary;
}): FinancialHealth {
  const { income, expense, previousExpense, savingsRate, expensePercent, monthlyBudget } = params;

  let savingsPoints = 18;
  if (expense === 0 && income === 0) {
    savingsPoints = 30;
  } else if (income > 0 && savingsRate !== null) {
    if (savingsRate >= 30) savingsPoints = 45;
    else if (savingsRate >= 20) savingsPoints = 38;
    else if (savingsRate >= 10) savingsPoints = 28;
    else if (savingsRate > 0) savingsPoints = 16;
    else savingsPoints = 0;
  } else if (expense === 0) {
    savingsPoints = 45;
  }

  const hasBudgets = Boolean(monthlyBudget.overall || monthlyBudget.categories.length > 0);
  let budgetPoints = 20;
  if (hasBudgets) {
    const allTracked = [
      ...(monthlyBudget.overall ? [monthlyBudget.overall] : []),
      ...monthlyBudget.categories,
    ];
    const exceededCount = allTracked.filter((item) => item.status === "exceeded").length;
    const warningCount = allTracked.filter((item) => item.status === "warning").length;
    budgetPoints = Math.max(0, 30 - exceededCount * 10 - warningCount * 4);
  } else if (previousExpense > 0) {
    if (expensePercent <= 0) budgetPoints = 24;
    else if (expensePercent <= 15) budgetPoints = 18;
    else if (expensePercent <= 35) budgetPoints = 10;
    else budgetPoints = 4;
  }

  let stabilityPoints = 20;
  if (previousExpense > 0) {
    if (expensePercent <= -10) stabilityPoints = 25;
    else if (expensePercent <= 5) stabilityPoints = 22;
    else if (expensePercent <= 20) stabilityPoints = 15;
    else if (expensePercent <= 40) stabilityPoints = 8;
    else stabilityPoints = 3;
  }

  const score = Math.max(0, Math.min(100, savingsPoints + budgetPoints + stabilityPoints));
  const grade: FinancialHealth["grade"] =
    score >= 80 ? "Excellent" : score >= 65 ? "Good" : score >= 45 ? "Fair" : "Needs Attention";
  const tone: FinancialHealth["tone"] = score >= 75 ? "ok" : score >= 45 ? "warning" : "exceeded";

  let summary = "Balanced cash flow with controlled spending.";
  if (expense === 0 && income === 0) {
    summary = "Record income and expenses in this period to unlock your full health score.";
  } else if (income > 0 && savingsRate !== null && savingsRate < 0) {
    summary = "Expenses exceed income in this period—trim top categories or pause non-essential spend.";
  } else if (hasBudgets && monthlyBudget.alerts.some((item) => item.status === "exceeded")) {
    summary = "One or more monthly budgets are exceeded; tighten daily spending for the rest of the month.";
  } else if (income === 0 && expense > 0) {
    summary = "Add your income transactions to measure your true savings rate accurately.";
  } else if (score >= 80) {
    summary = "Strong savings buffer, disciplined spending, and healthy budget compliance.";
  } else if (score >= 65) {
    summary = "Healthy trajectory—keep monitoring high-growth categories to protect savings.";
  } else {
    summary = "Spending is rising faster than ideal; review category spikes and daily pace.";
  }

  return {
    score,
    grade,
    tone,
    savingsPoints,
    budgetPoints,
    stabilityPoints,
    summary,
  };
}

function buildInsights(params: {
  periodName: "week" | "month" | "year";
  income: number;
  expense: number;
  net: number;
  savingsRate: number | null;
  dailyAverage: number;
  previousDailyAverage: number;
  projectedTotal: number;
  noSpendDays: number;
  elapsedDays: number;
  monthlyBudget: MonthlyBudgetSummary;
  biggestIncrease: CategoryTrend | null;
  biggestSaving: CategoryTrend | null;
  weekdayAvg: number;
  weekendAvg: number;
  ticketTiers: TicketTier[];
}): ActionableInsight[] {
  const {
    periodName,
    income,
    expense,
    net,
    savingsRate,
    dailyAverage,
    previousDailyAverage,
    projectedTotal,
    noSpendDays,
    elapsedDays,
    monthlyBudget,
    biggestIncrease,
    biggestSaving,
    weekdayAvg,
    weekendAvg,
    ticketTiers,
  } = params;

  if (expense === 0 && income === 0) {
    return [
      {
        id: "empty",
        tone: "neutral",
        tag: "Getting started",
        title: `No transactions recorded this ${periodName}`,
        detail: "Log income and expenses via Telegram or Transactions to generate measurable insights.",
      },
    ];
  }

  const insights: ActionableInsight[] = [];

  if (income > 0 && savingsRate !== null) {
    if (savingsRate >= 20) {
      insights.push({
        id: "savings",
        tone: "positive",
        tag: "Savings rate",
        title: `${savingsRate}% saved (Rp ${formatRupiah(net)} surplus)`,
        detail: `Above the 20% healthy benchmark for this ${periodName}.`,
      });
    } else if (savingsRate >= 0) {
      insights.push({
        id: "savings",
        tone: "warning",
        tag: "Thin margin",
        title: `Only ${savingsRate}% of income saved this ${periodName}`,
        detail: `Target at least 20% savings (need Rp ${formatRupiah(Math.max(0, Math.round(income * 0.2 - net)))} more buffer).`,
      });
    } else {
      insights.push({
        id: "savings",
        tone: "exceeded",
        tag: "Cash deficit",
        title: `Spending exceeds income by Rp ${formatRupiah(Math.abs(net))}`,
        detail: `Expenses are ${Math.round((expense / income) * 100)}% of income this ${periodName}.`,
      });
    }
  } else if (expense > 0) {
    insights.push({
      id: "no-income",
      tone: "neutral",
      tag: "Income missing",
      title: `Rp ${formatRupiah(expense)} spent with no income logged`,
      detail: `Record salary or income for this ${periodName} to measure your savings rate.`,
    });
  }

  if (periodName === "month" && monthlyBudget.overall && expense > 0) {
    const cap = monthlyBudget.overall.limit;
    if (projectedTotal > cap) {
      insights.push({
        id: "pace",
        tone: "exceeded",
        tag: "Pace warning",
        title: `Projected Rp ${formatRupiah(projectedTotal)} vs Rp ${formatRupiah(cap)} cap`,
        detail: `Keep daily spend under Rp ${formatRupiah(monthlyBudget.safeDailySpend ?? 0)}/day for the next ${monthlyBudget.remainingDays} days.`,
      });
    } else {
      insights.push({
        id: "pace",
        tone: "positive",
        tag: "Monthly pace",
        title: `On pace for Rp ${formatRupiah(projectedTotal)} (${Math.round((projectedTotal / cap) * 100)}% of cap)`,
        detail: `Current average is Rp ${formatRupiah(dailyAverage)}/day across ${elapsedDays} days.`,
      });
    }
  } else if (expense > 0) {
    const paceNote =
      previousDailyAverage > 0
        ? dailyAverage <= previousDailyAverage
          ? `Down from Rp ${formatRupiah(previousDailyAverage)}/day in the previous ${periodName}.`
          : `Up from Rp ${formatRupiah(previousDailyAverage)}/day in the previous ${periodName}.`
        : `Projected end-of-${periodName} total: Rp ${formatRupiah(projectedTotal)}.`;
    insights.push({
      id: "pace",
      tone: previousDailyAverage > 0 && dailyAverage > previousDailyAverage * 1.15 ? "warning" : "neutral",
      tag: "Spending pace",
      title: `Averaging Rp ${formatRupiah(dailyAverage)}/day`,
      detail: paceNote,
    });
  }

  if (biggestIncrease && biggestIncrease.deltaAmount > 0) {
    const pctText =
      biggestIncrease.deltaPercent !== null ? ` (+${biggestIncrease.deltaPercent}%)` : " (new this period)";
    insights.push({
      id: "spike",
      tone: biggestIncrease.deltaPercent !== null && biggestIncrease.deltaPercent >= 40 ? "warning" : "neutral",
      tag: "Top driver",
      title: `${biggestIncrease.category} rose Rp ${formatRupiah(biggestIncrease.deltaAmount)}${pctText}`,
      detail: `Now ${biggestIncrease.share}% of total expenses (${biggestIncrease.count} transactions).`,
    });
  } else if (biggestSaving && biggestSaving.deltaAmount < 0) {
    insights.push({
      id: "saving-cat",
      tone: "positive",
      tag: "Best cutback",
      title: `${biggestSaving.category} dropped Rp ${formatRupiah(Math.abs(biggestSaving.deltaAmount))}`,
      detail: `Strong reduction compared with the previous ${periodName}.`,
    });
  }

  const smallTier = ticketTiers.find((tier) => tier.id === "small");
  if (weekendAvg > 0 && weekdayAvg > 0 && weekendAvg > weekdayAvg * 1.35) {
    const ratio = (weekendAvg / weekdayAvg).toFixed(1);
    insights.push({
      id: "behavior",
      tone: "warning",
      tag: "Weekend habit",
      title: `Weekend spend is ${ratio}x higher than weekdays`,
      detail: `Rp ${formatRupiah(weekendAvg)}/day on Sat–Sun vs Rp ${formatRupiah(weekdayAvg)}/day on Mon–Fri.`,
    });
  } else if (smallTier && smallTier.share >= 30 && smallTier.count >= 5) {
    insights.push({
      id: "behavior",
      tone: "warning",
      tag: "Small buys",
      title: `${smallTier.count} small purchases (≤ Rp 50k) make up ${smallTier.share}% of spend`,
      detail: `Small frequent buys totaled Rp ${formatRupiah(smallTier.total)} this ${periodName}.`,
    });
  } else if (noSpendDays > 0 && expense > 0) {
    insights.push({
      id: "behavior",
      tone: "positive",
      tag: "Discipline",
      title: `${noSpendDays} zero-spend day${noSpendDays > 1 ? "s" : ""} out of ${elapsedDays}`,
      detail: `Keeping zero-spend days helps bring your daily average down.`,
    });
  }

  return insights.slice(0, 4);
}

export function buildAnalyticsReport(
  transactions: AnalyticsTransaction[],
  budgets: BudgetRecord[],
  period: AnalyticsPeriod,
  now = new Date(),
): AnalyticsReport {
  const window = getPeriodWindow(period, now);

  const parsedRows = transactions
    .map((tx) => ({ tx, ms: Date.parse(tx.created_at) }))
    .filter((row) => !Number.isNaN(row.ms));

  const allTimeIncome = sumByType(parsedRows, "pemasukan");
  const allTimeExpense = sumByType(parsedRows, "pengeluaran");

  const currentRows = parsedRows.filter((row) => row.ms >= window.startMs && row.ms < window.endMs);
  const previousRows = parsedRows.filter(
    (row) => row.ms >= window.previousStartMs && row.ms < window.previousEndMs,
  );

  const currentIncome = sumByType(currentRows, "pemasukan");
  const currentExpense = sumByType(currentRows, "pengeluaran");
  const currentNet = currentIncome - currentExpense;
  const currentSavingsRate = currentIncome > 0 ? Math.round((currentNet / currentIncome) * 100) : null;

  const previousIncome = sumByType(previousRows, "pemasukan");
  const previousExpense = sumByType(previousRows, "pengeluaran");
  const previousNet = previousIncome - previousExpense;
  const previousSavingsRate = previousIncome > 0 ? Math.round((previousNet / previousIncome) * 100) : null;

  const currentExpenses = currentRows.filter((row) => row.tx.jenis === "pengeluaran");
  const previousExpenses = previousRows.filter((row) => row.tx.jenis === "pengeluaran");

  const dailyAverage = Math.round(currentExpense / window.elapsedDays);
  const previousDailyAverage = Math.round(previousExpense / Math.max(1, window.previousTotalDays));
  const projectedTotal = Math.round(dailyAverage * window.totalDays);
  const averageTicket = currentExpenses.length ? Math.round(currentExpense / currentExpenses.length) : 0;

  const activeDateKeys = new Set(currentExpenses.map((row) => formatWibDateInput(row.ms)));
  const activeSpendDays = activeDateKeys.size;
  const noSpendDays = Math.max(0, window.elapsedDays - activeSpendDays);

  const flow = buildFlowBuckets(period, window, currentRows);
  const maxFlow = Math.max(...flow.flatMap((bucket) => [bucket.income, bucket.expense]), 1);

  const currentCategoryMap = new Map<string, { amount: number; count: number }>();
  for (const row of currentExpenses) {
    const existing = currentCategoryMap.get(row.tx.kategori) ?? { amount: 0, count: 0 };
    existing.amount += Number(row.tx.nominal) || 0;
    existing.count += 1;
    currentCategoryMap.set(row.tx.kategori, existing);
  }

  const previousCategoryMap = new Map<string, number>();
  for (const row of previousExpenses) {
    previousCategoryMap.set(
      row.tx.kategori,
      (previousCategoryMap.get(row.tx.kategori) ?? 0) + (Number(row.tx.nominal) || 0),
    );
  }

  const categories: CategoryTrend[] = [...currentCategoryMap.entries()]
    .map(([category, stats]) => {
      const previousAmount = previousCategoryMap.get(category) ?? 0;
      const deltaAmount = stats.amount - previousAmount;
      const deltaPercent = previousAmount > 0 ? Math.round((deltaAmount / previousAmount) * 100) : null;
      return {
        category,
        amount: stats.amount,
        previousAmount,
        share: currentExpense > 0 ? Math.round((stats.amount / currentExpense) * 100) : 0,
        count: stats.count,
        deltaAmount,
        deltaPercent,
        isNew: previousAmount === 0 && stats.amount > 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const allCategoryComparisons: CategoryTrend[] = [...categories];
  for (const [category, previousAmount] of previousCategoryMap.entries()) {
    if (!currentCategoryMap.has(category) && previousAmount > 0) {
      allCategoryComparisons.push({
        category,
        amount: 0,
        previousAmount,
        share: 0,
        count: 0,
        deltaAmount: -previousAmount,
        deltaPercent: -100,
        isNew: false,
      });
    }
  }

  const biggestIncrease =
    allCategoryComparisons
      .filter((item) => item.deltaAmount > 0)
      .sort((a, b) => b.deltaAmount - a.deltaAmount)[0] ?? null;

  const biggestSaving =
    allCategoryComparisons
      .filter((item) => item.deltaAmount < 0)
      .sort((a, b) => a.deltaAmount - b.deltaAmount)[0] ?? null;

  const topExpenses = [...currentExpenses]
    .map((row) => row.tx)
    .sort((a, b) => b.nominal - a.nominal)
    .slice(0, 5);

  // Weekly spending rhythm (Mon..Sun)
  const dayTotals = Array.from({ length: 7 }, () => 0);
  const dayCounts = Array.from({ length: 7 }, () => 0);
  const dayOccurrences = Array.from({ length: 7 }, () => 0);

  for (let d = window.startMs; d < window.elapsedEndMs; d += DAY_MS) {
    dayOccurrences[wibWeekdayMon0(d)] += 1;
  }

  for (const row of currentExpenses) {
    const idx = wibWeekdayMon0(row.ms);
    dayTotals[idx] += Number(row.tx.nominal) || 0;
    dayCounts[idx] += 1;
  }

  const days: WeekdayPattern[] = WEEKDAY_LABELS.map((label, dayIndex) => ({
    dayIndex,
    label,
    total: dayTotals[dayIndex],
    average: Math.round(dayTotals[dayIndex] / Math.max(1, dayOccurrences[dayIndex])),
    count: dayCounts[dayIndex],
    isWeekend: dayIndex >= 5,
  }));

  const weekdayTotal = days.slice(0, 5).reduce((sum, item) => sum + item.total, 0);
  const weekdayOcc = dayOccurrences.slice(0, 5).reduce((sum, count) => sum + count, 0);
  const weekendTotal = days.slice(5).reduce((sum, item) => sum + item.total, 0);
  const weekendOcc = dayOccurrences.slice(5).reduce((sum, count) => sum + count, 0);

  const weekdayAvg = weekdayOcc > 0 ? Math.round(weekdayTotal / weekdayOcc) : 0;
  const weekendAvg = weekendOcc > 0 ? Math.round(weekendTotal / weekendOcc) : 0;
  const peakDay =
    currentExpenses.length > 0
      ? [...days].sort((a, b) => b.average - a.average || b.total - a.total)[0]
      : null;

  // Purchase size tiers
  const tierAccum = {
    small: { count: 0, total: 0 },
    medium: { count: 0, total: 0 },
    large: { count: 0, total: 0 },
  };
  for (const row of currentExpenses) {
    const amount = Number(row.tx.nominal) || 0;
    if (amount <= 50_000) {
      tierAccum.small.count += 1;
      tierAccum.small.total += amount;
    } else if (amount <= 250_000) {
      tierAccum.medium.count += 1;
      tierAccum.medium.total += amount;
    } else {
      tierAccum.large.count += 1;
      tierAccum.large.total += amount;
    }
  }

  const ticketTiers: TicketTier[] = [
    {
      id: "small",
      label: "Small",
      rangeLabel: "≤ Rp 50k",
      count: tierAccum.small.count,
      total: tierAccum.small.total,
      share: currentExpense > 0 ? Math.round((tierAccum.small.total / currentExpense) * 100) : 0,
    },
    {
      id: "medium",
      label: "Medium",
      rangeLabel: "Rp 50k–250k",
      count: tierAccum.medium.count,
      total: tierAccum.medium.total,
      share: currentExpense > 0 ? Math.round((tierAccum.medium.total / currentExpense) * 100) : 0,
    },
    {
      id: "large",
      label: "Large",
      rangeLabel: "> Rp 250k",
      count: tierAccum.large.count,
      total: tierAccum.large.total,
      share: currentExpense > 0 ? Math.round((tierAccum.large.total / currentExpense) * 100) : 0,
    },
  ];

  const monthlyBudget = computeMonthlyBudgetSummary(budgets, transactions, now);
  const expensePercent = percentChange(currentExpense, previousExpense);
  const incomePercent = percentChange(currentIncome, previousIncome);
  const dailyAveragePercent = percentChange(dailyAverage, previousDailyAverage);

  const health = computeFinancialHealth({
    income: currentIncome,
    expense: currentExpense,
    previousExpense,
    savingsRate: currentSavingsRate,
    expensePercent,
    monthlyBudget,
  });

  const insights = buildInsights({
    periodName: window.periodName,
    income: currentIncome,
    expense: currentExpense,
    net: currentNet,
    savingsRate: currentSavingsRate,
    dailyAverage,
    previousDailyAverage,
    projectedTotal,
    noSpendDays,
    elapsedDays: window.elapsedDays,
    monthlyBudget,
    biggestIncrease,
    biggestSaving,
    weekdayAvg,
    weekendAvg,
    ticketTiers,
  });

  return {
    period,
    periodName: window.periodName,
    fromDate: window.fromDate,
    toDate: window.toDate,
    rangeLabel: window.rangeLabel,
    previousRangeLabel: window.previousRangeLabel,
    totalDays: window.totalDays,
    elapsedDays: window.elapsedDays,
    previousTotalDays: window.previousTotalDays,
    allTime: {
      income: allTimeIncome,
      expense: allTimeExpense,
      net: allTimeIncome - allTimeExpense,
    },
    current: {
      income: currentIncome,
      expense: currentExpense,
      net: currentNet,
      savingsRate: currentSavingsRate,
      txCount: currentRows.length,
      expenseCount: currentExpenses.length,
    },
    previous: {
      income: previousIncome,
      expense: previousExpense,
      net: previousNet,
      savingsRate: previousSavingsRate,
    },
    deltas: {
      expensePercent,
      incomePercent,
      dailyAveragePercent,
    },
    pace: {
      dailyAverage,
      previousDailyAverage,
      projectedTotal,
      averageTicket,
      activeSpendDays,
      noSpendDays,
    },
    flow,
    maxFlow,
    categories,
    biggestIncrease,
    biggestSaving,
    topExpenses,
    rhythm: {
      days,
      weekdayAvg,
      weekendAvg,
      peakDay,
    },
    ticketTiers,
    monthlyBudget,
    health,
    insights,
  };
}
