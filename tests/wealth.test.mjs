import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const ts = require("typescript");

function loadWealthModule() {
  const code = ts.transpileModule(readFileSync("lib/wealth.ts", "utf8"), {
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

const { computeWithdrawPnl, computeWealthSummary, getPlatformsByType, getWealthPlatform } =
  loadWealthModule();

test("computeWithdrawPnl calculates profit, loss, and break-even accurately", () => {
  assert.deepEqual(computeWithdrawPnl(1_000_000, 1_250_000), {
    profitLoss: 250_000,
    percent: 25,
    tone: "profit",
  });

  assert.deepEqual(computeWithdrawPnl(2_000_000, 1_850_000), {
    profitLoss: -150_000,
    percent: -7.5,
    tone: "loss",
  });

  assert.deepEqual(computeWithdrawPnl(500_000, 500_000), {
    profitLoss: 0,
    percent: 0,
    tone: "even",
  });

  assert.deepEqual(computeWithdrawPnl(0, 100_000), {
    profitLoss: 100_000,
    percent: 0,
    tone: "profit",
  });
});

test("computeWealthSummary aggregates active capital, savings/investment split, withdrawals, and realized P/L", () => {
  const summary = computeWealthSummary(
    [
      {
        id: 1,
        user_id: "u1",
        name: "Gotrade",
        type: "investment",
        capital: 3_000_000,
        total_deposited: 5_000_000,
        total_withdrawn: 2_350_000,
        realized_pnl: 350_000,
        note: "US stocks",
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-15T00:00:00Z",
      },
      {
        id: 2,
        user_id: "u1",
        name: "Superbank",
        type: "savings",
        capital: 10_000_000,
        total_deposited: 10_000_000,
        total_withdrawn: 0,
        realized_pnl: 0,
        note: "Emergency fund",
        created_at: "2026-12-02T00:00:00Z",
        updated_at: "2026-12-02T00:00:00Z",
      },
      {
        id: 3,
        user_id: "u1",
        name: "Crypto",
        type: "investment",
        capital: 0,
        total_deposited: 1_000_000,
        total_withdrawn: 900_000,
        realized_pnl: -100_000,
        note: "",
        created_at: "2026-12-03T00:00:00Z",
        updated_at: "2026-12-10T00:00:00Z",
      },
    ],
    [
      {
        id: 10,
        user_id: "u1",
        account_id: 1,
        account_name: "Gotrade",
        action: "deposit",
        capital_amount: 5_000_000,
        received_amount: 5_000_000,
        profit_loss: 0,
        note: "",
        created_at: "2026-12-01T00:00:00Z",
      },
      {
        id: 11,
        user_id: "u1",
        account_id: 1,
        account_name: "Gotrade",
        action: "withdraw",
        capital_amount: 2_000_000,
        received_amount: 2_350_000,
        profit_loss: 350_000,
        note: "Take profit",
        created_at: "2026-12-15T00:00:00Z",
      },
      {
        id: 12,
        user_id: "u1",
        account_id: 3,
        account_name: "Crypto",
        action: "withdraw",
        capital_amount: 1_000_000,
        received_amount: 900_000,
        profit_loss: -100_000,
        note: "Cut loss",
        created_at: "2026-12-10T00:00:00Z",
      },
    ],
  );

  assert.equal(summary.activeCapital, 13_000_000);
  assert.equal(summary.savingsCapital, 10_000_000);
  assert.equal(summary.investmentCapital, 3_000_000);
  assert.equal(summary.totalWithdrawn, 3_250_000);
  assert.equal(summary.totalRealizedPnl, 250_000);
  assert.equal(summary.activeCount, 2);
  assert.equal(summary.withdrawCount, 2);
});

test("wealth platform catalog filters by type and resolves logos by name", () => {
  assert.deepEqual(
    getPlatformsByType("investment").map((p) => p.name),
    ["Gotrade", "Stockbit"],
  );
  assert.deepEqual(
    getPlatformsByType("savings").map((p) => p.name),
    ["Superbank"],
  );
  assert.equal(getWealthPlatform("gotrade")?.logo, "/gotrade.png");
  assert.equal(getWealthPlatform("Stockbit")?.logo, "/stockbit.png");
  assert.equal(getWealthPlatform("Superbank")?.logo, "/superbank.jpg");
});
