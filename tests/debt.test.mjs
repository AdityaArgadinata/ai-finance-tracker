import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const ts = require("typescript");

function loadDebtModule() {
  const code = ts.transpileModule(readFileSync("lib/debt.ts", "utf8"), {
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

const { computeDebtSummary, jakartaTodayDate } = loadDebtModule();

test("jakartaTodayDate uses Asia/Jakarta timezone", () => {
  // 2026-12-13T18:00:00Z is 2026-12-14 01:00 WIB
  assert.equal(jakartaTodayDate(new Date("2026-12-13T18:00:00Z")), "2026-12-14");
});

test("computeDebtSummary totals payable, receivable, partial payments, overdue, and sorting", () => {
  const now = new Date("2026-12-13T05:00:00Z"); // 2026-12-13 WIB
  const summary = computeDebtSummary(
    [
      {
        id: 1,
        user_id: "u1",
        direction: "payable",
        person: "Budi",
        amount: 250000,
        paid_amount: 100000,
        note: "Split dinner",
        due_date: "2026-12-10",
        status: "open",
        settled_at: null,
        created_at: "2026-12-01T10:00:00Z",
        updated_at: "2026-12-01T10:00:00Z",
      },
      {
        id: 2,
        user_id: "u1",
        direction: "receivable",
        person: "Rina",
        amount: 500000,
        paid_amount: 0,
        note: "Concert ticket",
        due_date: "2026-12-15",
        status: "open",
        settled_at: null,
        created_at: "2026-12-05T10:00:00Z",
        updated_at: "2026-12-05T10:00:00Z",
      },
      {
        id: 3,
        user_id: "u1",
        direction: "payable",
        person: "Andi",
        amount: 75000,
        paid_amount: 75000,
        note: "Coffee",
        due_date: null,
        status: "paid",
        settled_at: "2026-12-11T10:00:00Z",
        created_at: "2026-12-09T10:00:00Z",
        updated_at: "2026-12-11T10:00:00Z",
      },
    ],
    now,
  );

  assert.equal(summary.totalPayableOpen, 150000);
  assert.equal(summary.totalReceivableOpen, 500000);
  assert.equal(summary.netPosition, 350000);
  assert.equal(summary.payableOpenCount, 1);
  assert.equal(summary.receivableOpenCount, 1);
  assert.equal(summary.openCount, 2);
  assert.equal(summary.paidCount, 1);
  assert.equal(summary.overdueCount, 1);

  // Overdue open debt comes first, paid comes last
  assert.deepEqual(
    summary.items.map((item) => item.person),
    ["Budi", "Rina", "Andi"],
  );
  assert.equal(summary.items[0].remaining, 150000);
  assert.equal(summary.items[0].progressPercent, 40);
  assert.equal(summary.items[0].isOverdue, true);
  assert.equal(summary.items[0].daysUntilDue, -3);
  assert.equal(summary.items[1].isOverdue, false);
  assert.equal(summary.items[1].daysUntilDue, 2);
  assert.equal(summary.items[2].remaining, 0);
});
