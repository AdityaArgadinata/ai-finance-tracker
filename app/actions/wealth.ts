"use server";

import { revalidatePath } from "next/cache";
import { createAuthClient } from "@/lib/supabase-auth";
import { computeWithdrawPnl, type WealthAccountType } from "@/lib/wealth";

function refreshWealth() {
  revalidatePath("/wealth");
  revalidatePath("/wealth/history");
}

function isMissingWealthTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    (/user_wealth_/i.test(error.message ?? "") && /does not exist|could not find/i.test(error.message ?? ""))
  );
}

function parseAccountType(raw: FormDataEntryValue | null): WealthAccountType | null {
  const val = String(raw ?? "").trim();
  if (val === "savings" || val === "investment") return val;
  return null;
}

export async function createWealthAccount(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const type = parseAccountType(formData.get("type"));
  const capital = Math.round(Number(formData.get("capital")));
  const note = String(formData.get("note") ?? "").trim().slice(0, 200);

  if (!name) return { error: "Platform or account name is required." };
  if (!type) return { error: "Please choose Savings or Investment." };
  if (!Number.isFinite(capital) || capital <= 0) return { error: "Capital amount must be greater than 0." };

  const { data: created, error } = await supabase
    .from("user_wealth_accounts")
    .insert({
      user_id: user.id,
      name,
      type,
      capital,
      total_deposited: capital,
      total_withdrawn: 0,
      realized_pnl: 0,
      note,
    })
    .select("id")
    .single();

  if (error) {
    if (isMissingWealthTable(error)) {
      return { error: "Wealth tables are not set up yet. Please run the user_wealth SQL migration in Supabase." };
    }
    return { error: error.message };
  }

  await supabase.from("user_wealth_history").insert({
    user_id: user.id,
    account_id: created.id,
    account_name: name,
    action: "deposit",
    capital_amount: capital,
    received_amount: capital,
    profit_loss: 0,
    note: note || "Initial capital",
  });

  refreshWealth();
  return {};
}

export async function depositWealth(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const id = Number(formData.get("id"));
  const amount = Math.round(Number(formData.get("amount")));
  const note = String(formData.get("note") ?? "").trim().slice(0, 200);

  if (!Number.isSafeInteger(id) || id <= 0) return { error: "Invalid account." };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Top-up amount must be greater than 0." };

  const { data: existing, error: fetchError } = await supabase
    .from("user_wealth_accounts")
    .select("id, name, capital, total_deposited")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    if (isMissingWealthTable(fetchError)) {
      return { error: "Wealth tables are not set up yet. Please run the user_wealth SQL migration in Supabase." };
    }
    return { error: fetchError.message };
  }
  if (!existing) return { error: "Account not found." };

  const nextCapital = (Number(existing.capital) || 0) + amount;
  const nextDeposited = (Number(existing.total_deposited) || 0) + amount;

  const { error: updateError } = await supabase
    .from("user_wealth_accounts")
    .update({
      capital: nextCapital,
      total_deposited: nextDeposited,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (updateError) return { error: updateError.message };

  await supabase.from("user_wealth_history").insert({
    user_id: user.id,
    account_id: id,
    account_name: existing.name,
    action: "deposit",
    capital_amount: amount,
    received_amount: amount,
    profit_loss: 0,
    note: note || "Top up capital",
  });

  refreshWealth();
  return {};
}

export async function transferBalanceToWealth(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const id = Number(formData.get("account_id"));
  const amount = Math.round(Number(formData.get("amount")));
  const note = String(formData.get("note") ?? "").trim().slice(0, 200);

  if (!Number.isSafeInteger(id) || id <= 0) return { error: "Please choose a Wealth account." };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Transfer amount must be greater than 0." };

  const { data: existing, error: fetchError } = await supabase
    .from("user_wealth_accounts")
    .select("id, name, capital, total_deposited")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    if (isMissingWealthTable(fetchError)) {
      return { error: "Wealth tables are not set up yet. Please run the user_wealth SQL migration in Supabase." };
    }
    return { error: fetchError.message };
  }
  if (!existing) return { error: "Wealth account not found." };

  const nextCapital = (Number(existing.capital) || 0) + amount;
  const nextDeposited = (Number(existing.total_deposited) || 0) + amount;

  const { error: updateError } = await supabase
    .from("user_wealth_accounts")
    .update({
      capital: nextCapital,
      total_deposited: nextDeposited,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (updateError) return { error: updateError.message };

  await supabase.from("user_wealth_history").insert({
    user_id: user.id,
    account_id: id,
    account_name: existing.name,
    action: "deposit",
    capital_amount: amount,
    received_amount: amount,
    profit_loss: 0,
    note: note ? `From Total balance · ${note}` : "Transferred from Total balance",
  });

  const currentOffset =
    typeof user.user_metadata.balance_offset === "number" &&
    Number.isFinite(user.user_metadata.balance_offset)
      ? Math.round(user.user_metadata.balance_offset)
      : 0;

  const { error: balanceError } = await supabase.auth.updateUser({
    data: { balance_offset: currentOffset - amount },
  });

  if (balanceError) {
    console.error("Failed to deduct Total balance after Wealth transfer:", balanceError);
    return { error: "Funds added to Wealth, but failed to update Total balance. Please adjust it in Account settings." };
  }

  refreshWealth();
  revalidatePath("/");
  revalidatePath("/accounts");
  return {};
}

export async function withdrawWealth(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const id = Number(formData.get("id"));
  const mode = String(formData.get("mode") ?? "full");
  const receivedAmount = Math.round(Number(formData.get("received_amount")));
  const note = String(formData.get("note") ?? "").trim().slice(0, 200);

  if (!Number.isSafeInteger(id) || id <= 0) return { error: "Invalid account." };
  if (!Number.isFinite(receivedAmount) || receivedAmount < 0) {
    return { error: "Withdraw amount cannot be negative." };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("user_wealth_accounts")
    .select("id, name, capital, total_withdrawn, realized_pnl")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    if (isMissingWealthTable(fetchError)) {
      return { error: "Wealth tables are not set up yet. Please run the user_wealth SQL migration in Supabase." };
    }
    return { error: fetchError.message };
  }
  if (!existing) return { error: "Account not found." };

  const currentCapital = Number(existing.capital) || 0;
  if (currentCapital <= 0) return { error: "No active capital left to withdraw." };

  const capitalWithdrawn =
    mode === "partial"
      ? Math.round(Number(formData.get("capital_withdrawn")))
      : currentCapital;

  if (!Number.isFinite(capitalWithdrawn) || capitalWithdrawn <= 0) {
    return { error: "Capital withdrawn must be greater than 0." };
  }
  if (capitalWithdrawn > currentCapital) {
    return { error: "Capital withdrawn cannot exceed active capital." };
  }

  const { profitLoss } = computeWithdrawPnl(capitalWithdrawn, receivedAmount);
  const nextCapital = Math.max(0, currentCapital - capitalWithdrawn);
  const nextWithdrawn = (Number(existing.total_withdrawn) || 0) + receivedAmount;
  const nextPnl = (Number(existing.realized_pnl) || 0) + profitLoss;

  const { error: updateError } = await supabase
    .from("user_wealth_accounts")
    .update({
      capital: nextCapital,
      total_withdrawn: nextWithdrawn,
      realized_pnl: nextPnl,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (updateError) return { error: updateError.message };

  const { error: histError } = await supabase.from("user_wealth_history").insert({
    user_id: user.id,
    account_id: id,
    account_name: existing.name,
    action: "withdraw",
    capital_amount: capitalWithdrawn,
    received_amount: receivedAmount,
    profit_loss: profitLoss,
    note,
  });

  if (histError) return { error: histError.message };

  refreshWealth();
  return {};
}

export async function updateWealthAccount(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const id = Number(formData.get("id"));
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const type = parseAccountType(formData.get("type"));
  const note = String(formData.get("note") ?? "").trim().slice(0, 200);

  if (!Number.isSafeInteger(id) || id <= 0) return { error: "Invalid account." };
  if (!name) return { error: "Platform or account name is required." };
  if (!type) return { error: "Please choose Savings or Investment." };

  const { error } = await supabase
    .from("user_wealth_accounts")
    .update({
      name,
      type,
      note,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  refreshWealth();
  return {};
}

export async function deleteWealthAccount(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const id = Number(formData.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) return { error: "Invalid account." };

  const { error } = await supabase
    .from("user_wealth_accounts")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  refreshWealth();
  return {};
}

export async function deleteWealthHistoryEntry(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Please sign in again." };

  const historyId = Number(formData.get("id"));
  if (!Number.isSafeInteger(historyId) || historyId <= 0) return { error: "Invalid history entry." };

  const { data: entry, error: fetchError } = await supabase
    .from("user_wealth_history")
    .select("id, account_id, action, capital_amount, received_amount, profit_loss, note")
    .eq("id", historyId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    if (isMissingWealthTable(fetchError)) {
      return { error: "Wealth tables are not set up yet." };
    }
    return { error: fetchError.message };
  }
  if (!entry) return { error: "History entry not found." };

  const { data: account, error: accError } = await supabase
    .from("user_wealth_accounts")
    .select("id, capital, total_deposited, total_withdrawn, realized_pnl")
    .eq("id", entry.account_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (accError) return { error: accError.message };

  const capitalAmt = Number(entry.capital_amount) || 0;
  const receivedAmt = Number(entry.received_amount) || 0;
  const pnlAmt = Number(entry.profit_loss) || 0;

  if (account) {
    if (entry.action === "deposit") {
      const nextCapital = Math.max(0, (Number(account.capital) || 0) - capitalAmt);
      const nextDeposited = Math.max(0, (Number(account.total_deposited) || 0) - capitalAmt);
      const { error: updateError } = await supabase
        .from("user_wealth_accounts")
        .update({
          capital: nextCapital,
          total_deposited: nextDeposited,
          updated_at: new Date().toISOString(),
        })
        .eq("id", account.id)
        .eq("user_id", user.id);
      if (updateError) return { error: updateError.message };
    } else if (entry.action === "withdraw") {
      const nextCapital = (Number(account.capital) || 0) + capitalAmt;
      const nextWithdrawn = Math.max(0, (Number(account.total_withdrawn) || 0) - receivedAmt);
      const nextPnl = (Number(account.realized_pnl) || 0) - pnlAmt;
      const { error: updateError } = await supabase
        .from("user_wealth_accounts")
        .update({
          capital: nextCapital,
          total_withdrawn: nextWithdrawn,
          realized_pnl: nextPnl,
          updated_at: new Date().toISOString(),
        })
        .eq("id", account.id)
        .eq("user_id", user.id);
      if (updateError) return { error: updateError.message };
    }
  }

  const { error: deleteError } = await supabase
    .from("user_wealth_history")
    .delete()
    .eq("id", historyId)
    .eq("user_id", user.id);

  if (deleteError) return { error: deleteError.message };

  // If this deposit was created via Dashboard "Move cash", also return the cash to Total balance.
  if (
    entry.action === "deposit" &&
    /^(Transferred from Total balance|From Total balance · )/i.test(String(entry.note ?? ""))
  ) {
    const currentOffset =
      typeof user.user_metadata.balance_offset === "number" &&
      Number.isFinite(user.user_metadata.balance_offset)
        ? Math.round(user.user_metadata.balance_offset)
        : 0;
    await supabase.auth.updateUser({
      data: { balance_offset: currentOffset + capitalAmt },
    });
    revalidatePath("/");
    revalidatePath("/accounts");
  }

  refreshWealth();
  return {};
}
