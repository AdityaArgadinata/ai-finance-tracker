export const OVERALL_BUDGET_KEY = "__TOTAL__";
export const OVERALL_AUTO_BUDGET_KEY = "__TOTAL_AUTO__";

export type OverallBudgetMode = "custom" | "auto";

export const EXPENSE_CATEGORIES = [
  "Cafe",
  "Date",
  "Makanan & Minuman",
  "Rokok",
  "Transportasi",
  "Belanja",
  "Skincare",
  "Laundry",
  "Tagihan & Utilitas",
  "Hiburan",
  "Kesehatan",
  "Pendidikan",
  "Lain-lain",
] as const;

export interface BudgetRecord {
  id?: number;
  user_id?: string;
  kategori: string;
  amount: number;
  alert_threshold?: number;
}

export interface BudgetExpenseInput {
  kategori: string;
  nominal: number;
  jenis?: string;
  created_at?: string;
}

export type BudgetStatus = "ok" | "warning" | "exceeded";

export interface BudgetProgress {
  kategori: string;
  label: string;
  isOverall: boolean;
  limit: number;
  spent: number;
  remaining: number;
  percent: number;
  threshold: number;
  status: BudgetStatus;
}

export interface JakartaMonthRange {
  monthKey: string;
  monthLabel: string;
  fromDate: string;
  toDate: string;
  startIso: string;
  endIso: string;
  daysInMonth: number;
  dayOfMonth: number;
  remainingDays: number;
}

export interface MonthlyBudgetSummary {
  monthKey: string;
  monthLabel: string;
  fromDate: string;
  toDate: string;
  daysInMonth: number;
  dayOfMonth: number;
  remainingDays: number;
  totalSpent: number;
  overall: BudgetProgress | null;
  overallMode: OverallBudgetMode | null;
  overallThreshold: number;
  categoryBudgetTotal: number;
  categories: BudgetProgress[];
  alerts: BudgetProgress[];
  safeDailySpend: number | null;
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function jakartaMonthRange(now = new Date()): JakartaMonthRange {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const year = Number(values.year);
  const month = Number(values.month);
  const dayOfMonth = Number(values.day);
  const monthStr = String(month).padStart(2, "0");
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthKey = `${year}-${monthStr}`;
  const monthLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 1)));

  const startMs = Date.UTC(year, month - 1, 1) - WIB_OFFSET_MS;
  const endMs = Date.UTC(year, month, 1) - WIB_OFFSET_MS;

  return {
    monthKey,
    monthLabel,
    fromDate: `${monthKey}-01`,
    toDate: `${monthKey}-${String(daysInMonth).padStart(2, "0")}`,
    startIso: new Date(startMs).toISOString(),
    endIso: new Date(endMs).toISOString(),
    daysInMonth,
    dayOfMonth,
    remainingDays: Math.max(daysInMonth - dayOfMonth + 1, 1),
  };
}

function buildProgress(budget: BudgetRecord, spent: number): BudgetProgress {
  const limit = Number(budget.amount);
  const threshold = Math.min(100, Math.max(1, Number(budget.alert_threshold ?? 80)));
  const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
  const remaining = limit - spent;
  const status: BudgetStatus = spent >= limit ? "exceeded" : percent >= threshold ? "warning" : "ok";
  const isOverall = budget.kategori === OVERALL_BUDGET_KEY;

  return {
    kategori: budget.kategori,
    label: isOverall ? "Monthly Overall" : budget.kategori,
    isOverall,
    limit,
    spent,
    remaining,
    percent,
    threshold,
    status,
  };
}

export function computeMonthlyBudgetSummary(
  budgets: BudgetRecord[],
  expenses: BudgetExpenseInput[],
  now = new Date(),
): MonthlyBudgetSummary {
  const range = jakartaMonthRange(now);
  const startMs = Date.parse(range.startIso);
  const endMs = Date.parse(range.endIso);

  let totalSpent = 0;
  const spentByCategory = new Map<string, number>();

  for (const expense of expenses) {
    if (expense.jenis !== undefined && expense.jenis !== "pengeluaran") continue;
    if (expense.created_at !== undefined) {
      const txMs = Date.parse(expense.created_at);
      if (Number.isNaN(txMs) || txMs < startMs || txMs >= endMs) continue;
    }
    const nominal = Number(expense.nominal) || 0;
    totalSpent += nominal;
    spentByCategory.set(expense.kategori, (spentByCategory.get(expense.kategori) ?? 0) + nominal);
  }

  let autoOverallRow: BudgetRecord | null = null;
  let customOverallRow: BudgetRecord | null = null;
  const categoryRows: BudgetRecord[] = [];

  for (const budget of budgets) {
    if (!budget) continue;
    if (budget.kategori === OVERALL_AUTO_BUDGET_KEY) {
      autoOverallRow = budget;
    } else if (budget.kategori === OVERALL_BUDGET_KEY) {
      if (Number(budget.amount) > 0) customOverallRow = budget;
    } else if (Number(budget.amount) > 0) {
      categoryRows.push(budget);
    }
  }

  const categoryBudgetTotal = categoryRows.reduce((sum, item) => sum + Number(item.amount), 0);
  const categories = categoryRows.map((budget) =>
    buildProgress(budget, spentByCategory.get(budget.kategori) ?? 0),
  );

  let overall: BudgetProgress | null = null;
  let overallMode: OverallBudgetMode | null = null;
  let overallThreshold = 80;

  if (autoOverallRow) {
    overallMode = "auto";
    overallThreshold = Math.min(100, Math.max(1, Number(autoOverallRow.alert_threshold ?? 80)));
    if (categoryBudgetTotal > 0) {
      overall = buildProgress(
        {
          ...autoOverallRow,
          kategori: OVERALL_BUDGET_KEY,
          amount: categoryBudgetTotal,
          alert_threshold: overallThreshold,
        },
        totalSpent,
      );
    }
  } else if (customOverallRow) {
    overallMode = "custom";
    overallThreshold = Math.min(100, Math.max(1, Number(customOverallRow.alert_threshold ?? 80)));
    overall = buildProgress(customOverallRow, totalSpent);
  }

  categories.sort((a, b) => b.percent - a.percent || b.spent - a.spent);

  const alerts = [
    ...(overall && overall.status !== "ok" ? [overall] : []),
    ...categories.filter((item) => item.status !== "ok"),
  ].sort((a, b) => {
    if (a.status !== b.status) return a.status === "exceeded" ? -1 : 1;
    return b.percent - a.percent || b.spent - a.spent;
  });

  const safeDailySpend = overall ? Math.max(0, Math.floor(overall.remaining / range.remainingDays)) : null;

  return {
    monthKey: range.monthKey,
    monthLabel: range.monthLabel,
    fromDate: range.fromDate,
    toDate: range.toDate,
    daysInMonth: range.daysInMonth,
    dayOfMonth: range.dayOfMonth,
    remainingDays: range.remainingDays,
    totalSpent,
    overall,
    overallMode,
    overallThreshold,
    categoryBudgetTotal,
    categories,
    alerts,
    safeDailySpend,
  };
}

export function formatRupiah(n: number): string {
  const rounded = Math.round(Math.abs(n));
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return n < 0 ? `-${formatted}` : formatted;
}

export function budgetProgressBar(percent: number, slots = 10): string {
  const filled = Math.max(0, Math.min(slots, Math.round((Math.min(percent, 100) / 100) * slots)));
  return "█".repeat(filled) + "░".repeat(slots - filled);
}

function formatTelegramStatusLine(progress: BudgetProgress, displayName: string): string {
  if (progress.status === "exceeded") {
    const over = Math.abs(progress.remaining);
    return over > 0
      ? `🚨 Budget ${displayName} over Rp ${formatRupiah(over)} dari limit Rp ${formatRupiah(progress.limit)} (${progress.percent}%)`
      : `🚨 Budget ${displayName} sudah mencapai limit Rp ${formatRupiah(progress.limit)} (100%)`;
  }
  if (progress.status === "warning") {
    return `⚠️ Budget ${displayName} sudah ${progress.percent}% (Rp ${formatRupiah(progress.spent)} / Rp ${formatRupiah(progress.limit)})`;
  }
  return `💡 Sisa budget ${displayName}: Rp ${formatRupiah(progress.remaining)} (${progress.percent}% terpakai)`;
}

export function telegramBudgetFeedback(
  summary: MonthlyBudgetSummary,
  recordedCategory: string,
): string | null {
  const categoryBudget = summary.categories.find((item) => item.kategori === recordedCategory);
  const lines: string[] = [];

  if (categoryBudget) {
    lines.push(formatTelegramStatusLine(categoryBudget, categoryBudget.kategori));
  }

  if (summary.overall) {
    if (!categoryBudget || summary.overall.status !== "ok") {
      lines.push(formatTelegramStatusLine(summary.overall, "bulanan"));
    }
  }

  return lines.length ? lines.join("\n") : null;
}

export function telegramBudgetCommandMessage(summary: MonthlyBudgetSummary): string {
  if (!summary.overall && summary.overallMode === null && summary.categories.length === 0) {
    return [
      `📊 Budget Bulan Ini (${summary.monthLabel})`,
      "Belum ada budget yang diatur.",
      "Buka Expanse → Budget untuk mengatur limit bulanan atau per kategori.",
    ].join("\n");
  }

  const lines: string[] = [`📊 Budget Bulan Ini (${summary.monthLabel})`];

  if (summary.overall) {
    const { overall } = summary;
    const icon = overall.status === "exceeded" ? "🚨" : overall.status === "warning" ? "⚠️" : "✅";
    const modeNote =
      summary.overallMode === "auto"
        ? ` · Otomatis (${summary.categories.length} kategori)`
        : "";
    lines.push(
      "",
      `${icon} Total Bulanan: Rp ${formatRupiah(overall.spent)} / Rp ${formatRupiah(overall.limit)} (${overall.percent}%)${modeNote}`,
      `${budgetProgressBar(overall.percent)}`,
    );
    if (overall.remaining >= 0) {
      lines.push(
        `Sisa: Rp ${formatRupiah(overall.remaining)} · Aman ~Rp ${formatRupiah(summary.safeDailySpend ?? 0)}/hari (${summary.remainingDays} hari tersisa)`,
      );
    } else {
      lines.push(`Over budget: Rp ${formatRupiah(Math.abs(overall.remaining))} (${summary.remainingDays} hari tersisa)`);
    }
  } else {
    lines.push("", `Total pengeluaran bulan ini: Rp ${formatRupiah(summary.totalSpent)}`);
    if (summary.overallMode === "auto") {
      lines.push("Mode total otomatis aktif — tambahkan budget kategori agar limit bulanan terhitung.");
    }
  }

  if (summary.categories.length > 0) {
    lines.push("", "Per Kategori:");
    for (const item of summary.categories) {
      const icon = item.status === "exceeded" ? "🚨" : item.status === "warning" ? "⚠️" : "•";
      lines.push(
        `${icon} ${item.kategori}: Rp ${formatRupiah(item.spent)} / Rp ${formatRupiah(item.limit)} (${item.percent}%)`,
      );
    }
  }

  return lines.join("\n");
}

export function telegramReportBudgetFooter(summary: MonthlyBudgetSummary): string | null {
  if (!summary.overall && summary.alerts.length === 0) return null;

  const lines: string[] = [];
  if (summary.overall) {
    const { overall } = summary;
    if (overall.remaining >= 0) {
      lines.push(
        `💡 Sisa budget bulan ini: Rp ${formatRupiah(overall.remaining)} (~Rp ${formatRupiah(summary.safeDailySpend ?? 0)}/hari, ${overall.percent}% terpakai)`,
      );
    } else {
      lines.push(
        `🚨 Budget bulanan over Rp ${formatRupiah(Math.abs(overall.remaining))} (${overall.percent}% dari Rp ${formatRupiah(overall.limit)})`,
      );
    }
  }

  const categoryAlerts = summary.alerts.filter((item) => !item.isOverall).slice(0, 3);
  for (const item of categoryAlerts) {
    const icon = item.status === "exceeded" ? "🚨" : "⚠️";
    lines.push(`${icon} ${item.kategori}: ${item.percent}% (Rp ${formatRupiah(item.spent)} / Rp ${formatRupiah(item.limit)})`);
  }

  return lines.length ? lines.join("\n") : null;
}
