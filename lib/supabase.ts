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

export async function getTransactions(): Promise<Transaction[]> {
  const supabase = await createAuthClient();
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching transactions:", error);
    return [];
  }

  return data ?? [];
}

export async function getBudgets(): Promise<Budget[]> {
  const supabase = await createAuthClient();
  const { data, error } = await supabase
    .from("user_budgets")
    .select("*")
    .order("kategori", { ascending: true });

  if (error) {
    console.error("Error fetching budgets:", error);
    return [];
  }

  return data ?? [];
}

export type Debt = DebtRecord;

export async function getDebts(): Promise<{ debts: Debt[]; missingTable: boolean }> {
  const supabase = await createAuthClient();
  const { data, error } = await supabase
    .from("user_debts")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    const missingTable =
      error.code === "42P01" ||
      error.code === "PGRST205" ||
      (/user_debts/i.test(error.message ?? "") && /does not exist|could not find/i.test(error.message ?? ""));
    if (!missingTable) {
      console.error("Error fetching debts:", error);
    }
    return { debts: [], missingTable };
  }

  return { debts: (data ?? []) as Debt[], missingTable: false };
}

export async function getWealthData(): Promise<{
  accounts: WealthAccount[];
  history: WealthHistoryEntry[];
  missingTable: boolean;
}> {
  const supabase = await createAuthClient();
  const [accountsRes, historyRes] = await Promise.all([
    supabase.from("user_wealth_accounts").select("*").order("created_at", { ascending: false }),
    supabase.from("user_wealth_history").select("*").order("created_at", { ascending: false }),
  ]);

  const checkMissing = (err: { code?: string; message?: string } | null) =>
    Boolean(
      err &&
        (err.code === "42P01" ||
          err.code === "PGRST205" ||
          (/user_wealth_/i.test(err.message ?? "") && /does not exist|could not find/i.test(err.message ?? ""))),
    );

  if (checkMissing(accountsRes.error) || checkMissing(historyRes.error)) {
    return { accounts: [], history: [], missingTable: true };
  }

  if (accountsRes.error) console.error("Error fetching wealth accounts:", accountsRes.error);
  if (historyRes.error) console.error("Error fetching wealth history:", historyRes.error);

  return {
    accounts: (accountsRes.data ?? []) as WealthAccount[],
    history: (historyRes.data ?? []) as WealthHistoryEntry[],
    missingTable: false,
  };
}
