import "./budget.css";
import { AppHeader } from "@/app/components/AppHeader";
import { BudgetManager } from "@/app/components/BudgetManager";
import { computeMonthlyBudgetSummary, EXPENSE_CATEGORIES } from "@/lib/budget";
import { getBudgets, getTransactions } from "@/lib/supabase";

export default async function BudgetPage() {
  const [budgets, transactions] = await Promise.all([getBudgets(), getTransactions()]);
  const summary = computeMonthlyBudgetSummary(budgets, transactions);
  const existingExpenseCategories = transactions
    .filter((tx) => tx.jenis === "pengeluaran")
    .map((tx) => tx.kategori);
  const knownCategories = [...new Set([...EXPENSE_CATEGORIES, ...existingExpenseCategories])];

  return (
    <main className="shell">
      <AppHeader active="budget" />
      <BudgetManager summary={summary} knownCategories={knownCategories} />
    </main>
  );
}
