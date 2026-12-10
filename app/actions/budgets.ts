"use server";

import { revalidatePath } from "next/cache";
import { OVERALL_AUTO_BUDGET_KEY, OVERALL_BUDGET_KEY } from "@/lib/budget";
import { createAuthClient } from "@/lib/supabase-auth";

const BUDGET_PATHS = ["/", "/budget", "/transactions", "/analytics", "/report"] as const;

function refreshBudgetPaths() {
  for (const path of BUDGET_PATHS) {
    revalidatePath(path);
  }
}

function isMissingBudgetTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /user_budgets/i.test(error.message ?? "") && /does not exist|could not find/i.test(error.message ?? "")
  );
}

export async function saveBudget(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const rawKategori = String(formData.get("kategori") ?? "").trim().slice(0, 100);
  const rawThreshold = formData.get("alert_threshold");
  const threshold = rawThreshold === null || rawThreshold === "" ? 80 : Math.round(Number(rawThreshold));

  if (!rawKategori) return { error: "Category is required." };
  if (!Number.isFinite(threshold) || threshold < 1 || threshold > 100) {
    return { error: "Alert threshold must be between 1% and 100%." };
  }

  if (rawKategori === OVERALL_BUDGET_KEY) {
    const overallMode = String(formData.get("overall_mode") ?? "custom");
    if (overallMode === "auto") {
      const { error } = await supabase.from("user_budgets").upsert(
        {
          user_id: user.id,
          kategori: OVERALL_AUTO_BUDGET_KEY,
          amount: 1,
          alert_threshold: threshold,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,kategori" },
      );

      if (error) {
        if (isMissingBudgetTable(error)) {
          return { error: "Budget table is not set up yet. Please run the user_budgets SQL migration in Supabase." };
        }
        return { error: error.message };
      }

      await supabase
        .from("user_budgets")
        .delete()
        .eq("user_id", user.id)
        .eq("kategori", OVERALL_BUDGET_KEY);

      refreshBudgetPaths();
      return {};
    }

    const amount = Math.round(Number(formData.get("amount")));
    if (!Number.isFinite(amount) || amount <= 0) return { error: "Budget amount must be greater than 0." };

    const { error } = await supabase.from("user_budgets").upsert(
      {
        user_id: user.id,
        kategori: OVERALL_BUDGET_KEY,
        amount,
        alert_threshold: threshold,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,kategori" },
    );

    if (error) {
      if (isMissingBudgetTable(error)) {
        return { error: "Budget table is not set up yet. Please run the user_budgets SQL migration in Supabase." };
      }
      return { error: error.message };
    }

    await supabase
      .from("user_budgets")
      .delete()
      .eq("user_id", user.id)
      .eq("kategori", OVERALL_AUTO_BUDGET_KEY);

    refreshBudgetPaths();
    return {};
  }

  const amount = Math.round(Number(formData.get("amount")));
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Budget amount must be greater than 0." };

  const { error } = await supabase.from("user_budgets").upsert(
    {
      user_id: user.id,
      kategori: rawKategori,
      amount,
      alert_threshold: threshold,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,kategori" },
  );

  if (error) {
    if (isMissingBudgetTable(error)) {
      return { error: "Budget table is not set up yet. Please run the user_budgets SQL migration in Supabase." };
    }
    return { error: error.message };
  }

  refreshBudgetPaths();
  return {};
}

export async function deleteBudget(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const kategori = String(formData.get("kategori") ?? "").trim();
  if (!kategori) return { error: "Invalid budget category." };

  const isOverall = kategori === OVERALL_BUDGET_KEY || kategori === OVERALL_AUTO_BUDGET_KEY;
  const query = supabase.from("user_budgets").delete().eq("user_id", user.id);
  const { error } = isOverall
    ? await query.in("kategori", [OVERALL_BUDGET_KEY, OVERALL_AUTO_BUDGET_KEY])
    : await query.eq("kategori", kategori);

  if (error) {
    if (isMissingBudgetTable(error)) {
      return { error: "Budget table is not set up yet. Please run the user_budgets SQL migration in Supabase." };
    }
    return { error: error.message };
  }

  refreshBudgetPaths();
  return {};
}
