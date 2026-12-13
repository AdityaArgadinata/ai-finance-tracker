"use server";

import { revalidatePath } from "next/cache";
import type { DebtDirection } from "@/lib/debt";
import { createAuthClient } from "@/lib/supabase-auth";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DEBT_PATHS = ["/transactions", "/transactions/debt"] as const;

function refreshDebtPaths() {
  for (const path of DEBT_PATHS) {
    revalidatePath(path);
  }
}

function isMissingDebtTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    (/user_debts/i.test(error.message ?? "") && /does not exist|could not find/i.test(error.message ?? ""))
  );
}

function parseDirection(raw: FormDataEntryValue | null): DebtDirection | null {
  const value = String(raw ?? "").trim();
  if (value === "payable" || value === "receivable") return value;
  return null;
}

function parseDueDate(raw: FormDataEntryValue | null): { value: string | null; error?: string } {
  const value = String(raw ?? "").trim();
  if (!value) return { value: null };
  if (!DATE_RE.test(value)) return { value: null, error: "Invalid due date format." };
  return { value };
}

export async function createDebt(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const direction = parseDirection(formData.get("direction"));
  const person = String(formData.get("person") ?? "").trim().slice(0, 100);
  const amount = Math.round(Number(formData.get("amount")));
  const note = String(formData.get("note") ?? "").trim().slice(0, 200);
  const dueDate = parseDueDate(formData.get("due_date"));

  if (!direction) return { error: "Please choose a valid debt type." };
  if (!person) return { error: "Person name is required." };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Amount must be greater than 0." };
  if (dueDate.error) return { error: dueDate.error };

  const { error } = await supabase.from("user_debts").insert({
    user_id: user.id,
    direction,
    person,
    amount,
    paid_amount: 0,
    note,
    due_date: dueDate.value,
    status: "open",
  });

  if (error) {
    if (isMissingDebtTable(error)) {
      return { error: "Debt table is not set up yet. Please run the user_debts SQL migration in Supabase." };
    }
    return { error: error.message };
  }

  refreshDebtPaths();
  return {};
}

export async function updateDebt(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const id = Number(formData.get("id"));
  const direction = parseDirection(formData.get("direction"));
  const person = String(formData.get("person") ?? "").trim().slice(0, 100);
  const amount = Math.round(Number(formData.get("amount")));
  const rawPaid = formData.get("paid_amount");
  const paidAmount = rawPaid === null || rawPaid === "" ? 0 : Math.round(Number(rawPaid));
  const note = String(formData.get("note") ?? "").trim().slice(0, 200);
  const dueDate = parseDueDate(formData.get("due_date"));

  if (!Number.isSafeInteger(id) || id <= 0) return { error: "Invalid debt record." };
  if (!direction) return { error: "Please choose a valid debt type." };
  if (!person) return { error: "Person name is required." };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Amount must be greater than 0." };
  if (!Number.isFinite(paidAmount) || paidAmount < 0) return { error: "Paid amount cannot be negative." };
  if (dueDate.error) return { error: dueDate.error };

  const clampedPaid = Math.min(paidAmount, amount);
  const isPaid = clampedPaid >= amount;
  const nowIso = new Date().toISOString();

  const { error } = await supabase
    .from("user_debts")
    .update({
      direction,
      person,
      amount,
      paid_amount: clampedPaid,
      note,
      due_date: dueDate.value,
      status: isPaid ? "paid" : "open",
      settled_at: isPaid ? nowIso : null,
      updated_at: nowIso,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    if (isMissingDebtTable(error)) {
      return { error: "Debt table is not set up yet. Please run the user_debts SQL migration in Supabase." };
    }
    return { error: error.message };
  }

  refreshDebtPaths();
  return {};
}

export async function recordDebtPayment(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const id = Number(formData.get("id"));
  const paymentAmount = Math.round(Number(formData.get("payment_amount")));

  if (!Number.isSafeInteger(id) || id <= 0) return { error: "Invalid debt record." };
  if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
    return { error: "Payment amount must be greater than 0." };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("user_debts")
    .select("amount, paid_amount")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    if (isMissingDebtTable(fetchError)) {
      return { error: "Debt table is not set up yet. Please run the user_debts SQL migration in Supabase." };
    }
    return { error: fetchError.message };
  }
  if (!existing) return { error: "Debt record not found." };

  const nextPaid = Math.min(Number(existing.amount), (Number(existing.paid_amount) || 0) + paymentAmount);
  const isPaid = nextPaid >= Number(existing.amount);
  const nowIso = new Date().toISOString();

  const { error } = await supabase
    .from("user_debts")
    .update({
      paid_amount: nextPaid,
      status: isPaid ? "paid" : "open",
      settled_at: isPaid ? nowIso : null,
      updated_at: nowIso,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  refreshDebtPaths();
  return {};
}

export async function toggleDebtStatus(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const id = Number(formData.get("id"));
  const nextStatus = String(formData.get("status") ?? "").trim();

  if (!Number.isSafeInteger(id) || id <= 0) return { error: "Invalid debt record." };
  if (nextStatus !== "paid" && nextStatus !== "open") return { error: "Invalid status." };

  const { data: existing, error: fetchError } = await supabase
    .from("user_debts")
    .select("amount")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    if (isMissingDebtTable(fetchError)) {
      return { error: "Debt table is not set up yet. Please run the user_debts SQL migration in Supabase." };
    }
    return { error: fetchError.message };
  }
  if (!existing) return { error: "Debt record not found." };

  const nowIso = new Date().toISOString();
  const isPaid = nextStatus === "paid";

  const { error } = await supabase
    .from("user_debts")
    .update({
      paid_amount: isPaid ? Number(existing.amount) : 0,
      status: nextStatus,
      settled_at: isPaid ? nowIso : null,
      updated_at: nowIso,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  refreshDebtPaths();
  return {};
}

export async function deleteDebt(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const id = Number(formData.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) return { error: "Invalid debt record." };

  const { error } = await supabase
    .from("user_debts")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    if (isMissingDebtTable(error)) {
      return { error: "Debt table is not set up yet. Please run the user_debts SQL migration in Supabase." };
    }
    return { error: error.message };
  }

  refreshDebtPaths();
  return {};
}
