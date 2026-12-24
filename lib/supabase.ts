import { cache } from "react";
import { createAuthClient } from "@/lib/supabase-auth";
import type { DebtRecord } from "@/lib/debt";
import type { WealthAccount, WealthHistoryEntry } from "@/lib/wealth";

export interface Transaction {
  id: number;
  created_at: string;
  jenis: "pemasukan" | "pengeluaran";
  kategori: string;
  item: string;
  nominal: number;
  user_id: string;
}

export interface Budget {
  id: number;
  user_id: string;
  kategori: string;
  amount: number;
  alert_threshold: number;
  created_at: string;
  updated_at: string;
}

const formatSupabaseError = (err: { code?: string; message?: string; details?: string; hint?: string } | null) => {
  if (!err) return "";
  return [err.code, err.message, err.details, err.hint].filter(Boolean).join(" | ");
};

export const getTransactions = cache(async (): Promise<Transaction[]> => {
  const supabase = await createAuthClient();
  const { data, error } = await supabase
    .from("transactions")
    .select("id, created_at, jenis, kategori, item, nominal, user_id")
    .order("created_at", { ascending: false });

  if (error) {
    const details = formatSupabaseError(error);
    if (details) console.warn("Error fetching transactions:", details);
    return [];
  }

  return data ?? [];
});

export const getBudgets = cache(async (): Promise<Budget[]> => {
  const supabase = await createAuthClient();
  const { data, error } = await supabase
    .from("user_budgets")
    .select("id, user_id, kategori, amount, alert_threshold, created_at, updated_at")
    .order("kategori", { ascending: true });

  if (error) {
    const details = formatSupabaseError(error);
    if (details) console.warn("Error fetching budgets:", details);
    return [];
  }

  return data ?? [];
});

export type Debt = DebtRecord;

export const getDebts = cache(async (): Promise<{ debts: Debt[]; missingTable: boolean }> => {
  const supabase = await createAuthClient();
  const { data, error } = await supabase
    .from("user_debts")
    .select("id, user_id, direction, person, amount, paid_amount, note, due_date, status, created_at, updated_at")
    .order("created_at", { ascending: false });

  if (error) {
    const missingTable =
      error.code === "42P01" ||
      error.code === "PGRST205" ||
      (/user_debts/i.test(error.message ?? "") && /does not exist|could not find/i.test(error.message ?? ""));
    if (!missingTable) {
      const details = formatSupabaseError(error);
      if (details) console.warn("Error fetching debts:", details);
    }
    return { debts: [], missingTable };
  }

  return { debts: (data ?? []) as Debt[], missingTable: false };
});

const isWealthTableMissing = (err: { code?: string; message?: string } | null) =>
  Boolean(
    err &&
      (err.code === "42P01" ||
        err.code === "PGRST205" ||
        (/user_wealth_/i.test(err.message ?? "") && /does not exist|could not find/i.test(err.message ?? ""))),
  );

export const getWealthData = cache(async (): Promise<{
  accounts: WealthAccount[];
  history: WealthHistoryEntry[];
  missingTable: boolean;
}> => {
  const supabase = await createAuthClient();
  const [accountsRes, historyRes] = await Promise.all([
    supabase
      .from("user_wealth_accounts")
      .select("id, user_id, name, type, capital, total_deposited, total_withdrawn, realized_pnl, note, created_at, updated_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("user_wealth_history")
      .select("id, user_id, account_id, account_name, action, capital_amount, received_amount, profit_loss, note, created_at")
      .order("created_at", { ascending: false }),
  ]);

  if (isWealthTableMissing(accountsRes.error) || isWealthTableMissing(historyRes.error)) {
    return { accounts: [], history: [], missingTable: true };
  }

  if (accountsRes.error) {
    const details = formatSupabaseError(accountsRes.error);
    if (details) console.warn("Error fetching wealth accounts:", details);
  }
  if (historyRes.error) {
    const details = formatSupabaseError(historyRes.error);
    if (details) console.warn("Error fetching wealth history:", details);
  }

  return {
    accounts: (accountsRes.data ?? []) as WealthAccount[],
    history: (historyRes.data ?? []) as WealthHistoryEntry[],
    missingTable: false,
  };
});

export const getWealthHistory = cache(async (): Promise<{
  history: WealthHistoryEntry[];
  missingTable: boolean;
}> => {
  const supabase = await createAuthClient();
  const historyRes = await supabase
    .from("user_wealth_history")
    .select("id, user_id, account_id, account_name, action, capital_amount, received_amount, profit_loss, note, created_at")
    .order("created_at", { ascending: false });

  if (isWealthTableMissing(historyRes.error)) {
    return { history: [], missingTable: true };
  }

  if (historyRes.error) {
    const details = formatSupabaseError(historyRes.error);
    if (details) console.warn("Error fetching wealth history:", details);
  }

  return {
    history: (historyRes.data ?? []) as WealthHistoryEntry[],
    missingTable: false,
  };
});

export const getWealthAccounts = cache(async (): Promise<Pick<WealthAccount, "id" | "name" | "type" | "capital">[]> => {
  const supabase = await createAuthClient();
  const { data, error } = await supabase
    .from("user_wealth_accounts")
    .select("id, name, type, capital")
    .order("created_at", { ascending: false });

  if (error) {
    if (!isWealthTableMissing(error)) {
      const details = formatSupabaseError(error);
      if (details) console.warn("Error fetching wealth accounts:", details);
    }
    return [];
  }

  return (data ?? []) as Pick<WealthAccount, "id" | "name" | "type" | "capital">[];
});
