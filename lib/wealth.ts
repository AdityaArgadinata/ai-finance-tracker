export type WealthAccountType = "savings" | "investment";
export type WealthActionType = "deposit" | "withdraw";

export interface WealthAccount {
  id: number;
  user_id: string;
  name: string;
  type: WealthAccountType;
  capital: number;
  total_deposited: number;
  total_withdrawn: number;
  realized_pnl: number;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface WealthHistoryEntry {
  id: number;
  user_id: string;
  account_id: number;
  account_name: string;
  action: WealthActionType;
  capital_amount: number;
  received_amount: number;
  profit_loss: number;
  note: string;
  created_at: string;
}

export interface WealthSummary {
  activeCapital: number;
  savingsCapital: number;
  investmentCapital: number;
  totalWithdrawn: number;
  totalRealizedPnl: number;
  activeCount: number;
  withdrawCount: number;
}

export function computeWithdrawPnl(capitalWithdrawn: number, receivedAmount: number): {
  profitLoss: number;
  percent: number;
  tone: "profit" | "loss" | "even";
} {
  const cap = Math.max(0, Math.round(capitalWithdrawn));
  const rec = Math.max(0, Math.round(receivedAmount));
  const profitLoss = rec - cap;
  const percent = cap > 0 ? Math.round((profitLoss / cap) * 1000) / 10 : 0;
  const tone = profitLoss > 0 ? "profit" : profitLoss < 0 ? "loss" : "even";
  return { profitLoss, percent, tone };
}

export function computeWealthSummary(
  accounts: WealthAccount[],
  history: WealthHistoryEntry[],
): WealthSummary {
  let activeCapital = 0;
  let savingsCapital = 0;
  let investmentCapital = 0;
  let totalWithdrawn = 0;
  let totalRealizedPnl = 0;
  let activeCount = 0;

  for (const acc of accounts) {
    const cap = Math.max(0, Number(acc.capital) || 0);
    activeCapital += cap;
    if (cap > 0) activeCount += 1;
    if (acc.type === "savings") savingsCapital += cap;
    else investmentCapital += cap;
    totalWithdrawn += Math.max(0, Number(acc.total_withdrawn) || 0);
    totalRealizedPnl += Number(acc.realized_pnl) || 0;
  }

  const withdrawCount = history.filter((item) => item.action === "withdraw").length;

  return {
    activeCapital,
    savingsCapital,
    investmentCapital,
    totalWithdrawn,
    totalRealizedPnl,
    activeCount,
    withdrawCount,
  };
}
