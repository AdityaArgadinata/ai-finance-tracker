import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const ts = require("typescript");

function transpile(filePath, mocks = {}) {
  const code = ts.transpileModule(readFileSync(filePath, "utf8"), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  }).outputText;
  const exports = {};
  new Function("require", "exports", code)((id) => mocks[id] ?? require(id), exports);
  return exports;
}

const budgetModule = transpile("lib/budget.ts");
const { buildAnalyticsReport } = transpile("lib/analytics.ts", { "./budget": budgetModule });
const { OVERALL_BUDGET_KEY } = budgetModule;

test("buildAnalyticsReport computes WIB month metrics, pace, no-spend days, and category deltas", () => {
  // 2026-11-10 12:00 WIB -> 10 elapsed days in 30-day November
  const now = new Date("2026-11-10T05:00:00Z");
  const budgets = [
    { kategori: OVERALL_BUDGET_KEY, amount: 3_000_000, alert_threshold: 80 },
    { kategori: "Cafe", amount: 300_000, alert_threshold: 80 },
  ];
  const transactions = [
    // Previous month (Oct WIB)
    { id: 1, created_at: "2026-10-15T05:00:00Z", jenis: "pemasukan", kategori: "Gaji", item: "Gaji Oct", nominal: 5_000_000 },
    { id: 2, created_at: "2026-10-16T05:00:00Z", jenis: "pengeluaran", kategori: "Cafe", item: "Kopi Oct", nominal: 100_000 },
    { id: 3, created_at: "2026-10-18T05:00:00Z", jenis: "pengeluaran", kategori: "Hiburan", item: "Nonton Oct", nominal: 400_000 },

    // Current month (Nov WIB) - spent across 3 distinct WIB days
    { id: 4, created_at: "2026-11-01T05:00:00Z", jenis: "pemasukan", kategori: "Gaji", item: "Gaji Nov", nominal: 6_000_000 },
    { id: 5, created_at: "2026-11-02T05:00:00Z", jenis: "pengeluaran", kategori: "Cafe", item: "Kopi 1", nominal: 150_000 },
    { id: 6, created_at: "2026-11-05T05:00:00Z", jenis: "pengeluaran", kategori: "Cafe", item: "Kopi 2", nominal: 100_000 },
    { id: 7, created_at: "2026-11-07T05:00:00Z", jenis: "pengeluaran", kategori: "Belanja", item: "Sepatu", nominal: 750_000 },
  ];

  const report = buildAnalyticsReport(transactions, budgets, "month", now);

  assert.equal(report.fromDate, "2026-11-01");
  assert.equal(report.toDate, "2026-11-30");
  assert.equal(report.elapsedDays, 10);
  assert.equal(report.totalDays, 30);

  assert.equal(report.current.income, 6_000_000);
  assert.equal(report.current.expense, 1_000_000);
  assert.equal(report.current.net, 5_000_000);
  assert.equal(report.current.savingsRate, 83);

  assert.equal(report.pace.dailyAverage, 100_000);
  assert.equal(report.pace.projectedTotal, 3_000_000);
  assert.equal(report.pace.activeSpendDays, 3);
  assert.equal(report.pace.noSpendDays, 7);
  assert.equal(report.pace.averageTicket, Math.round(1_000_000 / 3));

  // Category deltas & movers
  const belanja = report.categories.find((c) => c.category === "Belanja");
  const cafe = report.categories.find((c) => c.category === "Cafe");
  assert.equal(belanja?.isNew, true);
  assert.equal(belanja?.deltaAmount, 750_000);
  assert.equal(cafe?.deltaAmount, 150_000);
  assert.equal(cafe?.deltaPercent, 150);

  assert.equal(report.biggestIncrease?.category, "Belanja");
  assert.equal(report.biggestSaving?.category, "Hiburan");
  assert.equal(report.biggestSaving?.deltaAmount, -400_000);
});

test("buildAnalyticsReport computes weekly rhythm, ticket tiers, and health score contrast", () => {
  // 2026-11-08 is Sunday in WIB -> rolling 7 days is Mon Nov 2 .. Sun Nov 8 (1 occurrence per weekday)
  const now = new Date("2026-11-08T10:00:00Z");

  const healthyTx = [
    { id: 1, created_at: "2026-11-02T05:00:00Z", jenis: "pemasukan", kategori: "Gaji", item: "Gaji", nominal: 4_000_000 },
    { id: 2, created_at: "2026-11-03T05:00:00Z", jenis: "pengeluaran", kategori: "Makanan & Minuman", item: "Makan", nominal: 30_000 }, // small
    { id: 3, created_at: "2026-11-04T05:00:00Z", jenis: "pengeluaran", kategori: "Transportasi", item: "Bensin", nominal: 100_000 }, // medium
    { id: 4, created_at: "2026-11-07T05:00:00Z", jenis: "pengeluaran", kategori: "Belanja", item: "Jaket", nominal: 500_000 }, // large (Sat)
  ];
  const healthyBudgets = [{ kategori: OVERALL_BUDGET_KEY, amount: 2_000_000, alert_threshold: 80 }];
  const healthy = buildAnalyticsReport(healthyTx, healthyBudgets, "week", now);

  assert.equal(healthy.flow.length, 7);
  assert.equal(healthy.rhythm.peakDay?.label, "Sat");
  assert.equal(healthy.rhythm.weekendAvg, 250_000); // (500k + 0) / 2
  assert.equal(healthy.rhythm.weekdayAvg, 26_000); // (30k + 100k) / 5

  assert.deepEqual(
    healthy.ticketTiers.map((t) => [t.id, t.count, t.total]),
    [
      ["small", 1, 30_000],
      ["medium", 1, 100_000],
      ["large", 1, 500_000],
    ],
  );
  assert(healthy.health.score >= 80);
  assert.equal(healthy.health.grade, "Excellent");
  assert(healthy.insights.some((i) => i.id === "behavior" && i.title.includes("Weekend spend")));

  // Deficit + exceeded budgets scenario
  const riskyTx = [
    { id: 10, created_at: "2026-11-02T05:00:00Z", jenis: "pemasukan", kategori: "Gaji", item: "Freelance", nominal: 500_000 },
    { id: 11, created_at: "2026-11-05T05:00:00Z", jenis: "pengeluaran", kategori: "Cafe", item: "Cafe", nominal: 900_000 },
    // Previous week was 200k so +350% jump
    { id: 12, created_at: "2026-10-28T05:00:00Z", jenis: "pengeluaran", kategori: "Cafe", item: "Kopi", nominal: 200_000 },
  ];
  const tightBudgets = [
    { kategori: OVERALL_BUDGET_KEY, amount: 600_000, alert_threshold: 80 },
    { kategori: "Cafe", amount: 300_000, alert_threshold: 80 },
  ];
  const risky = buildAnalyticsReport(riskyTx, tightBudgets, "week", now);
  assert(risky.health.score < 45);
  assert.equal(risky.health.grade, "Needs Attention");
  assert(risky.insights.some((i) => i.tone === "exceeded"));
});

test("buildAnalyticsReport handles empty transactions gracefully", () => {
  const report = buildAnalyticsReport([], [], "month", new Date("2026-11-10T05:00:00Z"));
  assert.equal(report.current.expense, 0);
  assert.equal(report.current.savingsRate, null);
  assert.equal(report.rhythm.peakDay, null);
  assert.equal(report.insights.length, 1);
  assert.equal(report.insights[0].id, "empty");
});
