import { AppHeaderClient } from "@/app/components/AppHeaderClient";
import { computeMonthlyBudgetSummary, jakartaMonthRange } from "@/lib/budget";
import { createAuthClient } from "@/lib/supabase-auth";

export async function AppHeader() {
  let supabase;
  try {
    supabase = await createAuthClient();
  } catch {
    return null;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  const name = user?.user_metadata.full_name ?? user?.user_metadata.name ?? user?.email?.split("@")[0];
  if (error || !user || !name) return null;

  const monthRange = jakartaMonthRange();
  const [budgetsResult, expensesResult] = await Promise.all([
    supabase.from("user_budgets").select("kategori, amount, alert_threshold"),
    supabase
      .from("transactions")
      .select("kategori, nominal, jenis, created_at")
      .eq("jenis", "pengeluaran")
      .gte("created_at", monthRange.startIso)
      .lt("created_at", monthRange.endIso),
  ]);

  const budgetSummary = computeMonthlyBudgetSummary(
    budgetsResult.error ? [] : (budgetsResult.data ?? []),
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
