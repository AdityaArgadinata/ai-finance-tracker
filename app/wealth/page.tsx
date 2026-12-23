import "./wealth.css";
import { WealthManager } from "@/app/components/WealthManager";
import { getTransactions, getWealthData } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/supabase-auth";
import { computeWealthSummary, type PrimaryBankId } from "@/lib/wealth";

export default async function WealthPage() {
  const [{ accounts, history, missingTable }, transactions, user] = await Promise.all([
    getWealthData(),
    getTransactions(),
    getCurrentUser(),
  ]);
  const summary = computeWealthSummary(accounts, history);

  const rawBalance = transactions.reduce(
    (sum, tx) => sum + (tx.jenis === "pemasukan" ? tx.nominal : -tx.nominal),
    0,
  );
  const balanceOffset =
    typeof user?.user_metadata.balance_offset === "number" &&
    Number.isFinite(user.user_metadata.balance_offset)
      ? Math.round(user.user_metadata.balance_offset)
      : 0;
  const mainBalance = rawBalance + balanceOffset;
  const rawBank = typeof user?.user_metadata.primary_bank === "string" ? user.user_metadata.primary_bank : "";
  const primaryBank: PrimaryBankId =
    rawBank === "bca" || rawBank === "bri" || rawBank === "mandiri" ? rawBank : "";

  return (
    <main className="shell">
      <WealthManager
        accounts={accounts}
        summary={summary}
        missingTable={missingTable}
        mainBalance={mainBalance}
        balanceOffset={balanceOffset}
        primaryBank={primaryBank}
      />
    </main>
  );
}
