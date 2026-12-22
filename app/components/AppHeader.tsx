import { AppHeaderClient } from "@/app/components/AppHeaderClient";
import { computeMonthlyBudgetSummary, jakartaMonthRange } from "@/lib/budget";
import { getBudgets } from "@/lib/supabase";
import { createAuthClient, getCurrentUser } from "@/lib/supabase-auth";

export async function AppHeader() {
  const user = await getCurrentUser();
  const name = user?.user_metadata.full_name ?? user?.user_metadata.name ?? user?.email?.split("@")[0];
  if (!user || !name) return null;

  const supabase = await createAuthClient();
  const monthRange = jakartaMonthRange();
  const [budgets, expensesResult] = await Promise.all([
    getBudgets(),
    supabase
      .from("transactions")
      .select("kategori, nominal, jenis, created_at")
      .eq("jenis", "pengeluaran")
      .gte("created_at", monthRange.startIso)
      .lt("created_at", monthRange.endIso),
  ]);

  const budgetSummary = computeMonthlyBudgetSummary(
    budgets,
    expensesResult.error ? [] : (expensesResult.data ?? []),
  );
  const hasBudgets = Boolean(budgetSummary.overall || budgetSummary.categories.length > 0);

  return (
    <AppHeaderClient
      name={name}
      email={user.email}
      monthLabel={budgetSummary.monthLabel}
      fromDate={budgetSummary.fromDate}
      toDate={budgetSummary.toDate}
      hasBudgets={hasBudgets}
      alerts={budgetSummary.alerts.map((item) => ({
        kategori: item.kategori,
        label: item.label,
        spent: item.spent,
        limit: item.limit,
        percent: item.percent,
        status: item.status,
        isOverall: item.isOverall,
      }))}
    />
  );
}
