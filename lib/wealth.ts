export type WealthAccountType = "savings" | "investment";
export type WealthActionType = "deposit" | "withdraw";

export interface WealthPlatform {
  id: string;
  name: string;
  type: WealthAccountType;
  logo: string;
  cardBg: string;
  cardTone: "light" | "dark";
}

export const WEALTH_PLATFORMS: readonly WealthPlatform[] = [
  {
    id: "gotrade",
    name: "Gotrade",
    type: "investment",
    logo: "/gotrade.png",
    cardBg: "linear-gradient(135deg, #22D38B 0%, #0EA369 100%)",
    cardTone: "light",
  },
  {
    id: "stockbit",
    name: "Stockbit",
    type: "investment",
    logo: "/stockbit.png",
    cardBg: "linear-gradient(135deg, #323234 0%, #1B1B1D 100%)",
    cardTone: "light",
  },
  {
    id: "superbank",
    name: "Superbank",
    type: "savings",
    logo: "/superbank.jpg",
    cardBg: "linear-gradient(135deg, #AFF500 0%, #8BE000 100%)",
    cardTone: "dark",
  },
] as const;

export function getWealthCardTheme(
  name: string,
  type: WealthAccountType,
): { cardBg: string; cardTone: "light" | "dark" } {
  const platform = getWealthPlatform(name);
  if (platform) {
    return { cardBg: platform.cardBg, cardTone: platform.cardTone };
  }
  return type === "investment"
    ? { cardBg: "linear-gradient(135deg, #1E9E4A 0%, #127334 100%)", cardTone: "light" }
    : { cardBg: "linear-gradient(135deg, #1A75BC 0%, #0E5696 100%)", cardTone: "light" };
}

export type PrimaryBankId = "" | "bca" | "bri" | "mandiri";

export interface PrimaryBankOption {
  id: Exclude<PrimaryBankId, "">;
  name: string;
  logo: string;
  logoFit: "cover" | "contain";
  cardBg: string;
  cardTone: "light" | "dark";
}

export const PRIMARY_BANKS: readonly PrimaryBankOption[] = [
  {
    id: "bca",
    name: "BCA",
    logo: "/bank/bca-mobile-app-seeklogo.png",
    logoFit: "cover",
    cardBg: "linear-gradient(135deg, #1F7ED4 0%, #0D4FA6 100%)",
    cardTone: "light",
  },
  {
    id: "bri",
    name: "BRI",
    logo: "/bank/bank-bri-seeklogo.png",
    logoFit: "contain",
    cardBg: "linear-gradient(135deg, #0066B3 0%, #003F80 100%)",
    cardTone: "light",
  },
  {
    id: "mandiri",
    name: "Mandiri",
    logo: "/bank/bank-mandiri-seeklogo.png",
    logoFit: "contain",
    cardBg: "linear-gradient(135deg, #00468B 0%, #002654 100%)",
    cardTone: "light",
  },
] as const;

export function getPrimaryBank(id?: string | null): PrimaryBankOption | undefined {
  if (!id) return undefined;
  const normalized = id.trim().toLowerCase();
  return PRIMARY_BANKS.find((bank) => bank.id === normalized);
}

export function getPlatformsByType(type: WealthAccountType): WealthPlatform[] {
  return WEALTH_PLATFORMS.filter((platform) => platform.type === type);
}

export function getWealthPlatform(name: string): WealthPlatform | undefined {
  const normalized = name.trim().toLowerCase();
  return WEALTH_PLATFORMS.find(
    (platform) => platform.name.toLowerCase() === normalized || platform.id === normalized,
  );
}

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
