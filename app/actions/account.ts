"use server";

import { revalidatePath } from "next/cache";
import { createAuthClient } from "@/lib/supabase-auth";

export async function updateTotalBalance(formData: FormData) {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const rawInput = String(formData.get("balance") ?? "").trim();
  const desiredBalance = Number(rawInput);
  if (!rawInput || !Number.isFinite(desiredBalance) || desiredBalance < 0) {
    return { error: "Please enter a valid balance amount." };
  }

  const { data: txRows, error: txError } = await supabase
    .from("transactions")
    .select("jenis, nominal")
    .eq("user_id", user.id);

  if (txError) {
    console.error("Failed to calculate current balance:", txError);
    return { error: "Failed to read transactions. Please try again." };
  }

  const rawBalance = (txRows ?? []).reduce(
    (sum, tx) => sum + (tx.jenis === "pemasukan" ? Number(tx.nominal) || 0 : -(Number(tx.nominal) || 0)),
    0,
  );
  const balanceOffset = Math.round(desiredBalance) - rawBalance;

  const { error: updateError } = await supabase.auth.updateUser({
    data: { balance_offset: balanceOffset },
  });

  if (updateError) {
    console.error("Failed to update balance offset:", updateError);
    return { error: "Failed to save total balance. Please try again." };
  }

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/wealth");
  return { error: null, balanceOffset };
}

export async function resetTotalBalanceOffset() {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const { error: updateError } = await supabase.auth.updateUser({
    data: { balance_offset: 0 },
  });

  if (updateError) {
    console.error("Failed to reset balance offset:", updateError);
    return { error: "Failed to reset balance adjustment. Please try again." };
  }

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/wealth");
  return { error: null };
}

export async function updatePrimaryBank(formData: FormData) {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const raw = String(formData.get("bank") ?? "").trim().toLowerCase();
  const allowed = new Set(["", "bca", "bri", "mandiri"]);
  if (!allowed.has(raw)) {
    return { error: "Invalid bank selection." };
  }

  const { error: updateError } = await supabase.auth.updateUser({
    data: { primary_bank: raw },
  });

  if (updateError) {
    console.error("Failed to update primary bank:", updateError);
    return { error: "Failed to save bank card style. Please try again." };
  }

  revalidatePath("/wealth");
  return { error: null };
}

export async function resetAllTransactions() {
  const supabase = await createAuthClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const { error } = await supabase.from("transactions").delete().eq("user_id", user.id);
  if (error) {
    console.error("Failed to reset transactions:", error);
    return { error: "Failed to reset transactions. Please try again." };
  }

  await supabase.auth.updateUser({ data: { balance_offset: 0 } });

  for (const path of ["/", "/transactions", "/budget", "/wealth", "/report", "/accounts"]) {
    revalidatePath(path);
  }
  return { error: null };
}
