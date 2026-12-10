import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {
  computeMonthlyBudgetSummary,
  jakartaMonthRange,
  telegramReportBudgetFooter,
  type BudgetExpenseInput,
  type BudgetRecord,
} from "@/lib/budget";

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!);

export async function sendTelegramReport(request: Request, range: { start: string; end: string }, message: (expenses: { kategori: string; nominal: number }[]) => string) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const monthRange = jakartaMonthRange();
  const [
    { data: accounts, error: accountError },
    { data: expenses, error: expenseError },
    { data: budgets, error: budgetError },
    { data: monthExpenses, error: monthExpenseError },
  ] = await Promise.all([
    supabase.from("telegram_accounts").select("user_id, chat_id"),
    supabase.from("transactions").select("user_id, kategori, nominal").eq("jenis", "pengeluaran").gte("created_at", range.start).lte("created_at", range.end),
    supabase.from("user_budgets").select("user_id, kategori, amount, alert_threshold"),
    supabase.from("transactions").select("user_id, kategori, nominal, jenis, created_at").eq("jenis", "pengeluaran").gte("created_at", monthRange.startIso).lt("created_at", monthRange.endIso),
  ]);
  if (accountError || expenseError) return NextResponse.json({ error: "Failed to load expenses" }, { status: 500 });
  if (budgetError) console.error("Budget report lookup skipped:", budgetError);

  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return NextResponse.json({ error: "TELEGRAM_BOT_TOKEN is not configured" }, { status: 500 });

  const byUser = new Map<string, { kategori: string; nominal: number }[]>();
  for (const expense of expenses ?? []) {
    const userExpenses = byUser.get(expense.user_id) ?? [];
    userExpenses.push(expense);
    byUser.set(expense.user_id, userExpenses);
  }

  const budgetsByUser = new Map<string, BudgetRecord[]>();
  if (!budgetError) {
    for (const budget of budgets ?? []) {
      const list = budgetsByUser.get(budget.user_id) ?? [];
      list.push(budget);
      budgetsByUser.set(budget.user_id, list);
    }
  }

  const monthExpensesByUser = new Map<string, BudgetExpenseInput[]>();
  if (!monthExpenseError) {
    for (const expense of monthExpenses ?? []) {
      const list = monthExpensesByUser.get(expense.user_id) ?? [];
      list.push(expense);
      monthExpensesByUser.set(expense.user_id, list);
    }
  }

  const failed: number[] = [];
  for (const account of accounts ?? []) {
    const baseText = message(byUser.get(account.user_id) ?? []);
    const userBudgets = budgetsByUser.get(account.user_id) ?? [];
    let text = baseText;
    if (userBudgets.length > 0 && !monthExpenseError) {
      const summary = computeMonthlyBudgetSummary(userBudgets, monthExpensesByUser.get(account.user_id) ?? []);
      const footer = telegramReportBudgetFooter(summary);
      if (footer) text = `${baseText}\n\n${footer}`;
    }

    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: account.chat_id, text }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true) failed.push(account.chat_id);
  }

  if (failed.length) return NextResponse.json({ error: "Some Telegram messages failed", failed }, { status: 502 });
  return NextResponse.json({ sent: accounts?.length ?? 0 });
}
