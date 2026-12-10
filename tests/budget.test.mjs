import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const ts = require("typescript");

function loadBudgetModule() {
  const code = ts.transpileModule(readFileSync("lib/budget.ts", "utf8"), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  }).outputText;
  const exports = {};
  new Function("require", "exports", code)(require, exports);
  return exports;
}

const {
  OVERALL_BUDGET_KEY,
  OVERALL_AUTO_BUDGET_KEY,
  jakartaMonthRange,
  computeMonthlyBudgetSummary,
  telegramBudgetFeedback,
  telegramBudgetCommandMessage,
  telegramReportBudgetFooter,
} = loadBudgetModule();

test("jakartaMonthRange computes WIB month boundaries and remaining days", () => {
  // 2026-10-31T17:30:00Z is 2026-11-01 00:30 WIB
  const novStartWib = jakartaMonthRange(new Date("2026-10-31T17:30:00Z"));
  assert.equal(novStartWib.monthKey, "2026-11");
  assert.equal(novStartWib.fromDate, "2026-11-01");
  assert.equal(novStartWib.toDate, "2026-11-30");
  assert.equal(novStartWib.daysInMonth, 30);
  assert.equal(novStartWib.dayOfMonth, 1);
  assert.equal(novStartWib.remainingDays, 30);
  assert.equal(novStartWib.startIso, "2026-10-31T17:00:00.000Z");
  assert.equal(novStartWib.endIso, "2026-11-30T17:00:00.000Z");

  // 2026-11-30T16:00:00Z is 2026-11-30 23:00 WIB (last day)
  const novEndWib = jakartaMonthRange(new Date("2026-11-30T16:00:00Z"));
  assert.equal(novEndWib.monthKey, "2026-11");
  assert.equal(novEndWib.dayOfMonth, 30);
  assert.equal(novEndWib.remainingDays, 1);
});

test("computeMonthlyBudgetSummary filters WIB month expenses, computes statuses, alerts, and safe daily spend", () => {
  const now = new Date("2026-11-21T05:00:00Z"); // 2026-11-21 12:00 WIB -> 10 days remaining (21..30)
  const budgets = [
    { kategori: OVERALL_BUDGET_KEY, amount: 3_000_000, alert_threshold: 80 },
    { kategori: "Cafe", amount: 300_000, alert_threshold: 80 },
    { kategori: "Transportasi", amount: 500_000, alert_threshold: 80 },
    { kategori: "Belanja", amount: 400_000, alert_threshold: 75 },
  ];
  const expenses = [
    // Excluded: October WIB (2026-10-31T16:59:59Z = Oct 31 23:59:59 WIB)
    { kategori: "Cafe", nominal: 500_000, jenis: "pengeluaran", created_at: "2026-10-31T16:59:59.000Z" },
    // Excluded: Income
    { kategori: "Gaji", nominal: 10_000_000, jenis: "pemasukan", created_at: "2026-11-05T03:00:00Z" },
    // Excluded: December WIB (2026-11-30T17:00:00Z = Dec 1 00:00 WIB)
    { kategori: "Belanja", nominal: 999_000, jenis: "pengeluaran", created_at: "2026-11-30T17:00:00.000Z" },
    // Included in Nov WIB
    { kategori: "Cafe", nominal: 330_000, jenis: "pengeluaran", created_at: "2026-11-01T00:00:00Z" }, // 110% -> exceeded
    { kategori: "Transportasi", nominal: 425_000, jenis: "pengeluaran", created_at: "2026-11-10T12:00:00Z" }, // 85% -> warning
    { kategori: "Belanja", nominal: 100_000, jenis: "pengeluaran", created_at: "2026-11-15T12:00:00Z" }, // 25% -> ok
    { kategori: "Makanan & Minuman", nominal: 145_000, jenis: "pengeluaran", created_at: "2026-11-20T12:00:00Z" }, // unbudgeted
  ];

  const summary = computeMonthlyBudgetSummary(budgets, expenses, now);
  assert.equal(summary.totalSpent, 1_000_000);
  assert.equal(summary.remainingDays, 10);
  assert.equal(summary.overall?.spent, 1_000_000);
  assert.equal(summary.overall?.remaining, 2_000_000);
  assert.equal(summary.overall?.percent, 33);
  assert.equal(summary.overall?.status, "ok");
  assert.equal(summary.safeDailySpend, 200_000);

  // Sorted by percent descending
  assert.deepEqual(
    summary.categories.map((c) => [c.kategori, c.status, c.percent]),
    [
      ["Cafe", "exceeded", 110],
      ["Transportasi", "warning", 85],
      ["Belanja", "ok", 25],
    ],
  );

  // Alerts sorted exceeded first
  assert.deepEqual(
    summary.alerts.map((a) => [a.kategori, a.status]),
    [
      ["Cafe", "exceeded"],
      ["Transportasi", "warning"],
    ],
  );
});

test("Telegram budget helpers format feedback, /budget command, and report footer", () => {
  const now = new Date("2026-11-21T05:00:00Z");
  const budgets = [
    { kategori: OVERALL_BUDGET_KEY, amount: 2_000_000, alert_threshold: 80 },
    { kategori: "Cafe", amount: 200_000, alert_threshold: 80 },
    { kategori: "Transportasi", amount: 500_000, alert_threshold: 80 },
  ];
  const expenses = [
    { kategori: "Cafe", nominal: 235_000, jenis: "pengeluaran", created_at: "2026-11-12T05:00:00Z" },
    { kategori: "Transportasi", nominal: 425_000, jenis: "pengeluaran", created_at: "2026-11-15T05:00:00Z" },
    { kategori: "Belanja", nominal: 1_000_000, jenis: "pengeluaran", created_at: "2026-11-18T05:00:00Z" }, // overall total = 1.660.000 (83% -> warning)
  ];

  const summary = computeMonthlyBudgetSummary(budgets, expenses, now);

  const cafeFeedback = telegramBudgetFeedback(summary, "Cafe");
  assert(cafeFeedback?.includes("🚨 Budget Cafe over Rp 35.000 dari limit Rp 200.000"));
  assert(cafeFeedback?.includes("⚠️ Budget bulanan sudah 83%"));

  const unbudgetedFeedback = telegramBudgetFeedback(summary, "Belanja");
  assert(unbudgetedFeedback?.includes("⚠️ Budget bulanan sudah 83%"));
  assert(!unbudgetedFeedback?.includes("Belanja"));

  const cmd = telegramBudgetCommandMessage(summary);
  assert(cmd.includes("Total Bulanan: Rp 1.660.000 / Rp 2.000.000 (83%)"));
  assert(cmd.includes("Aman ~Rp 34.000/hari (10 hari tersisa)"));
  assert(cmd.includes("🚨 Cafe: Rp 235.000 / Rp 200.000 (118%)"));

  const footer = telegramReportBudgetFooter(summary);
  assert(footer?.includes("💡 Sisa budget bulan ini: Rp 340.000 (~Rp 34.000/hari, 83% terpakai)"));
  assert(footer?.includes("🚨 Cafe: 118%"));
  assert(footer?.includes("⚠️ Transportasi: 85%"));

  const emptySummary = computeMonthlyBudgetSummary([], [], now);
  assert.equal(telegramBudgetFeedback(emptySummary, "Cafe"), null);
  assert.equal(telegramReportBudgetFooter(emptySummary), null);
  assert(telegramBudgetCommandMessage(emptySummary).includes("Belum ada budget yang diatur."));
});

test("OVERALL_AUTO_BUDGET_KEY dynamically sums category budgets and updates Telegram output", () => {
  const now = new Date("2026-11-21T05:00:00Z"); // 10 days remaining
  const expenses = [
    { kategori: "Cafe", nominal: 150_000, jenis: "pengeluaran", created_at: "2026-11-05T05:00:00Z" },
    { kategori: "Belanja", nominal: 350_000, jenis: "pengeluaran", created_at: "2026-11-10T05:00:00Z" },
  ];

  // Auto mode with 0 category budgets
  const noCatSummary = computeMonthlyBudgetSummary(
    [{ kategori: OVERALL_AUTO_BUDGET_KEY, amount: 1, alert_threshold: 85 }],
    expenses,
    now,
  );
  assert.equal(noCatSummary.overall, null);
  assert.equal(noCatSummary.overallMode, "auto");
  assert.equal(noCatSummary.overallThreshold, 85);
  assert.equal(noCatSummary.categoryBudgetTotal, 0);
  assert(telegramBudgetCommandMessage(noCatSummary).includes("Mode total otomatis aktif"));

  // Auto mode with category budgets (300k + 700k = 1.000.000)
  const autoSummary = computeMonthlyBudgetSummary(
    [
      { kategori: OVERALL_AUTO_BUDGET_KEY, amount: 1, alert_threshold: 80 },
      { kategori: "Cafe", amount: 300_000, alert_threshold: 80 },
      { kategori: "Belanja", amount: 700_000, alert_threshold: 80 },
    ],
    expenses,
    now,
  );
  assert.equal(autoSummary.overallMode, "auto");
  assert.equal(autoSummary.categoryBudgetTotal, 1_000_000);
  assert.equal(autoSummary.overall?.limit, 1_000_000);
  assert.equal(autoSummary.overall?.spent, 500_000);
  assert.equal(autoSummary.overall?.remaining, 500_000);
  assert.equal(autoSummary.overall?.percent, 50);
  assert.equal(autoSummary.safeDailySpend, 50_000);

  // Adding a third category budget (500k) automatically increases overall limit to 1.500.000
  const updatedSummary = computeMonthlyBudgetSummary(
    [
      { kategori: OVERALL_AUTO_BUDGET_KEY, amount: 1, alert_threshold: 80 },
      { kategori: "Cafe", amount: 300_000, alert_threshold: 80 },
      { kategori: "Belanja", amount: 700_000, alert_threshold: 80 },
      { kategori: "Transportasi", amount: 500_000, alert_threshold: 80 },
    ],
    expenses,
    now,
  );
  assert.equal(updatedSummary.categoryBudgetTotal, 1_500_000);
  assert.equal(updatedSummary.overall?.limit, 1_500_000);
  assert.equal(updatedSummary.overall?.remaining, 1_000_000);

  const cmd = telegramBudgetCommandMessage(autoSummary);
  assert(cmd.includes("Total Bulanan: Rp 500.000 / Rp 1.000.000 (50%) · Otomatis (2 kategori)"));
  const feedback = telegramBudgetFeedback(autoSummary, "Transportasi");
  assert(feedback?.includes("Sisa budget bulanan: Rp 500.000 (50% terpakai)"));
});
