import { createAuthClient } from "@/lib/supabase-auth";
import type { DebtRecord } from "@/lib/debt";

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
