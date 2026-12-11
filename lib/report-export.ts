import ExcelJS from "exceljs";
import { computeMonthlyBudgetSummary, formatRupiah, type BudgetRecord, type BudgetStatus } from "./budget";

export interface ReportExportTransaction {
  created_at: string;
  item: string;
  kategori: string;
  jenis: "pemasukan" | "pengeluaran";
  nominal: number;
}

const monthKeyFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
});

const monthLabelFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Jakarta",
  month: "long",
  year: "numeric",
});

const wibDateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const RUPIAH_FMT = '"Rp" #,##0;"-Rp" #,##0;"Rp" 0';
const PERCENT_FMT = "0%";

const DARK_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF18181B" },
};

const SUBHEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF27272A" },
};

const SECTION_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFF3F4F6" },
};

const ZEBRA_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFF9FAFB" },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFE5E7EB" } },
  left: { style: "thin", color: { argb: "FFE5E7EB" } },
  bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
  right: { style: "thin", color: { argb: "FFE5E7EB" } },
};

const STATUS_LABEL: Record<BudgetStatus, string> = {
  ok: "On track",
  warning: "Near limit",
  exceeded: "Over budget",
};

const STATUS_COLOR: Record<BudgetStatus, string> = {
  ok: "FF15803D",
  warning: "FFB45309",
  exceeded: "FFB91C1C",
};

function applyBorder(row: ExcelJS.Row, colCount: number) {
  for (let col = 1; col <= colCount; col++) {
    row.getCell(col).border = THIN_BORDER;
  }
}

function styleTableHeader(row: ExcelJS.Row, colCount: number, rightAlignCols: number[] = []) {
  row.height = 24;
  for (let col = 1; col <= colCount; col++) {
    const cell = row.getCell(col);
    cell.fill = DARK_FILL;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.alignment = {
      vertical: "middle",
      horizontal: rightAlignCols.includes(col) ? "right" : "left",
    };
    cell.border = THIN_BORDER;
  }
}

export async function buildMonthlyReportWorkbook(params: {
  month: string;
  transactions: ReportExportTransaction[];
  budgets: BudgetRecord[];
}): Promise<Uint8Array> {
  const { month, transactions, budgets } = params;
  const monthAnchor = new Date(`${month}-01T00:00:00+07:00`);
  const monthLabel = monthLabelFormatter.format(monthAnchor);

  const monthTransactions = transactions
    .filter((tx) => monthKeyFormatter.format(new Date(tx.created_at)) === month)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

  let income = 0;
  let expense = 0;
  const categoryTotals = new Map<string, { income: number; expense: number; incomeCount: number; expenseCount: number }>();

  for (const tx of monthTransactions) {
    const entry = categoryTotals.get(tx.kategori) ?? {
      income: 0,
      expense: 0,
      incomeCount: 0,
      expenseCount: 0,
    };
    if (tx.jenis === "pemasukan") {
      income += tx.nominal;
      entry.income += tx.nominal;
      entry.incomeCount += 1;
    } else {
      expense += tx.nominal;
      entry.expense += tx.nominal;
      entry.expenseCount += 1;
    }
    categoryTotals.set(tx.kategori, entry);
  }

  const net = income - expense;
  const budgetSummary = computeMonthlyBudgetSummary(budgets, monthTransactions, monthAnchor);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Expanse";
  workbook.created = new Date();

  // ── Sheet 1: Summary ────────────────────────────────────────
  const summarySheet = workbook.addWorksheet("Summary");
  summarySheet.columns = [
    { width: 32 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 14 },
    { width: 16 },
  ];

  summarySheet.mergeCells("A1:F1");
  const titleCell = summarySheet.getCell("A1");
  titleCell.value = `Expanse — Monthly Financial Report (${monthLabel})`;
  titleCell.fill = DARK_FILL;
  titleCell.font = { bold: true, size: 13, color: { argb: "FFC5FF4A" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  summarySheet.getRow(1).height = 30;

  summarySheet.mergeCells("A2:F2");
  const subCell = summarySheet.getCell("A2");
  subCell.value = `Period: ${month} · Timezone: Asia/Jakarta (WIB)`;
  subCell.fill = SUBHEADER_FILL;
  subCell.font = { size: 10, color: { argb: "FFE4E4E7" } };
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  summarySheet.getRow(2).height = 20;

  summarySheet.addRow([]);

  // Section 1: Monthly Overview
  const overviewHeader = summarySheet.addRow(["Monthly Overview", "Value"]);
  styleTableHeader(overviewHeader, 2, [2]);

  const overviewRows: { label: string; value: number | string; numFmt?: string; color?: string; bold?: boolean }[] = [
    { label: "Total Income", value: income, numFmt: RUPIAH_FMT, color: "FF15803D", bold: true },
    { label: "Total Expense", value: expense, numFmt: RUPIAH_FMT, color: "FFB91C1C", bold: true },
    {
      label: "Net Balance",
      value: net,
      numFmt: RUPIAH_FMT,
      color: net >= 0 ? "FF15803D" : "FFB91C1C",
      bold: true,
    },
    {
      label: "Savings Rate",
      value: income > 0 ? net / income : "—",
      numFmt: income > 0 ? PERCENT_FMT : undefined,
      color: income > 0 ? (net >= 0 ? "FF15803D" : "FFB91C1C") : "FF6B7280",
    },
    { label: "Total Transactions", value: monthTransactions.length, numFmt: "#,##0" },
  ];

  overviewRows.forEach((item, idx) => {
    const row = summarySheet.addRow([item.label, item.value]);
    row.height = 20;
    row.getCell(1).font = { bold: Boolean(item.bold), size: 10 };
    row.getCell(1).alignment = { vertical: "middle", horizontal: "left" };
    const valCell = row.getCell(2);
    valCell.font = {
      bold: Boolean(item.bold),
      size: 10,
      ...(item.color ? { color: { argb: item.color } } : {}),
    };
    valCell.alignment = { vertical: "middle", horizontal: "right" };
    if (item.numFmt) valCell.numFmt = item.numFmt;
    if (idx % 2 === 1) {
      row.getCell(1).fill = ZEBRA_FILL;
      row.getCell(2).fill = ZEBRA_FILL;
    }
    applyBorder(row, 2);
  });

  // Section 2: Budget vs Actual
  if (budgetSummary.overall || budgetSummary.categories.length > 0) {
    summarySheet.addRow([]);
    const budgetTitleRow = summarySheet.addRow(["Budget vs Actual"]);
    summarySheet.mergeCells(budgetTitleRow.number, 1, budgetTitleRow.number, 6);
    budgetTitleRow.getCell(1).font = { bold: true, size: 11, color: { argb: "FF18181B" } };
    budgetTitleRow.getCell(1).fill = SECTION_FILL;
    budgetTitleRow.height = 22;

    const budgetHeader = summarySheet.addRow([
      "Category / Scope",
      "Monthly Limit",
      "Actual Spent",
      "Remaining / Over",
      "Usage",
      "Status",
    ]);
    styleTableHeader(budgetHeader, 6, [2, 3, 4, 5]);

    const budgetItems = [
      ...(budgetSummary.overall ? [budgetSummary.overall] : []),
      ...budgetSummary.categories,
    ];

    budgetItems.forEach((item, idx) => {
      const label = item.isOverall
        ? budgetSummary.overallMode === "auto"
          ? `Overall Monthly Budget (Auto · ${budgetSummary.categories.length} categories)`
          : "Overall Monthly Budget (Custom)"
        : item.kategori;
      const row = summarySheet.addRow([
        label,
        item.limit,
        item.spent,
        item.remaining,
        item.limit > 0 ? item.spent / item.limit : 0,
        STATUS_LABEL[item.status],
      ]);
      row.height = 20;
      row.getCell(1).font = { bold: item.isOverall, size: 10 };
      row.getCell(2).numFmt = RUPIAH_FMT;
      row.getCell(3).numFmt = RUPIAH_FMT;
      row.getCell(4).numFmt = RUPIAH_FMT;
      row.getCell(5).numFmt = PERCENT_FMT;
      for (let col = 2; col <= 5; col++) {
        row.getCell(col).alignment = { vertical: "middle", horizontal: "right" };
      }
      row.getCell(4).font = {
        size: 10,
        color: { argb: item.remaining < 0 ? "FFB91C1C" : "FF15803D" },
      };
      row.getCell(6).font = { bold: true, size: 10, color: { argb: STATUS_COLOR[item.status] } };
      row.getCell(6).alignment = { vertical: "middle", horizontal: "center" };

      if (idx % 2 === 1) {
        for (let col = 1; col <= 6; col++) row.getCell(col).fill = ZEBRA_FILL;
      }
      applyBorder(row, 6);
    });
  }

  // Section 3: Category Breakdown
  summarySheet.addRow([]);
  const catTitleRow = summarySheet.addRow(["Category Breakdown"]);
  summarySheet.mergeCells(catTitleRow.number, 1, catTitleRow.number, 5);
  catTitleRow.getCell(1).font = { bold: true, size: 11, color: { argb: "FF18181B" } };
  catTitleRow.getCell(1).fill = SECTION_FILL;
  catTitleRow.height = 22;

  const catHeader = summarySheet.addRow(["Category", "Type", "Transactions", "Amount", "Share"]);
  styleTableHeader(catHeader, 5, [3, 4, 5]);

  const expenseCats = [...categoryTotals.entries()]
    .filter(([, totals]) => totals.expense > 0)
    .sort(([, a], [, b]) => b.expense - a.expense)
    .map(([category, totals]) => ({
      category,
      type: "Expense" as const,
      count: totals.expenseCount,
      amount: totals.expense,
      share: expense > 0 ? totals.expense / expense : 0,
    }));

  const incomeCats = [...categoryTotals.entries()]
    .filter(([, totals]) => totals.income > 0)
    .sort(([, a], [, b]) => b.income - a.income)
    .map(([category, totals]) => ({
      category,
      type: "Income" as const,
      count: totals.incomeCount,
      amount: totals.income,
      share: income > 0 ? totals.income / income : 0,
    }));

  const allCatRows = [...expenseCats, ...incomeCats];
  if (allCatRows.length === 0) {
    const emptyRow = summarySheet.addRow(["No transactions in this month", "—", 0, 0, 0]);
    emptyRow.getCell(4).numFmt = RUPIAH_FMT;
    emptyRow.getCell(5).numFmt = PERCENT_FMT;
    applyBorder(emptyRow, 5);
  } else {
    allCatRows.forEach((item, idx) => {
      const row = summarySheet.addRow([item.category, item.type, item.count, item.amount, item.share]);
      row.height = 20;
      const color = item.type === "Income" ? "FF15803D" : "FFB91C1C";
      row.getCell(2).font = { bold: true, size: 10, color: { argb: color } };
      row.getCell(3).numFmt = "#,##0";
      row.getCell(3).alignment = { vertical: "middle", horizontal: "right" };
      row.getCell(4).numFmt = RUPIAH_FMT;
      row.getCell(4).font = { size: 10, color: { argb: color } };
      row.getCell(4).alignment = { vertical: "middle", horizontal: "right" };
      row.getCell(5).numFmt = PERCENT_FMT;
      row.getCell(5).alignment = { vertical: "middle", horizontal: "right" };
      if (idx % 2 === 1) {
        for (let col = 1; col <= 5; col++) row.getCell(col).fill = ZEBRA_FILL;
      }
      applyBorder(row, 5);
    });
  }

  // ── Sheet 2: Transactions ───────────────────────────────────
  const txSheet = workbook.addWorksheet("Transactions", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  txSheet.columns = [
    { header: "Date (WIB)", key: "date", width: 22 },
    { header: "Description", key: "description", width: 34 },
    { header: "Category", key: "category", width: 22 },
    { header: "Type", key: "type", width: 13 },
    { header: "Amount", key: "amount", width: 18 },
  ];
  txSheet.autoFilter = "A1:E1";
  styleTableHeader(txSheet.getRow(1), 5, [5]);

  monthTransactions.forEach((tx, idx) => {
    const isIncome = tx.jenis === "pemasukan";
    const row = txSheet.addRow({
      date: wibDateTimeFormatter.format(new Date(tx.created_at)),
      description: tx.item,
      category: tx.kategori,
      type: isIncome ? "Income" : "Expense",
      amount: tx.nominal,
    });
    row.height = 20;
    const color = isIncome ? "FF15803D" : "FFB91C1C";
    row.getCell(4).font = { bold: true, size: 10, color: { argb: color } };
    row.getCell(5).numFmt = RUPIAH_FMT;
    row.getCell(5).font = { size: 10, color: { argb: color } };
    row.getCell(5).alignment = { vertical: "middle", horizontal: "right" };
    if (idx % 2 === 1) {
      for (let col = 1; col <= 5; col++) row.getCell(col).fill = ZEBRA_FILL;
    }
    applyBorder(row, 5);
  });

  const totalRow = txSheet.addRow([
    `Net Balance (${monthTransactions.length} tx)`,
    `Income: Rp ${formatRupiah(income)} · Expense: Rp ${formatRupiah(expense)}`,
    "",
    net >= 0 ? "Surplus" : "Deficit",
    net,
  ]);
  totalRow.height = 24;
  for (let col = 1; col <= 5; col++) {
    totalRow.getCell(col).fill = SECTION_FILL;
    totalRow.getCell(col).font = { bold: true, size: 10 };
    totalRow.getCell(col).border = THIN_BORDER;
  }
  totalRow.getCell(4).font = {
    bold: true,
    size: 10,
    color: { argb: net >= 0 ? "FF15803D" : "FFB91C1C" },
  };
  totalRow.getCell(5).numFmt = RUPIAH_FMT;
  totalRow.getCell(5).font = {
    bold: true,
    size: 10,
    color: { argb: net >= 0 ? "FF15803D" : "FFB91C1C" },
  };
  totalRow.getCell(5).alignment = { vertical: "middle", horizontal: "right" };

  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}
