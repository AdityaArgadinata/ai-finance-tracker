"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Wallet } from "lucide-react";
import { computeWithdrawPnl, type WealthHistoryEntry } from "@/lib/wealth";
import { formatCurrency } from "@/lib/utils";

const historyDateFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

type HistoryFilter = "all" | "withdraw" | "deposit";

export function WealthHistoryView({
  history,
  missingTable,
}: {
  history: WealthHistoryEntry[];
  missingTable: boolean;
}) {
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");

  const filteredHistory = useMemo(() => {
    if (historyFilter === "all") return history;
    return history.filter((item) => item.action === historyFilter);
  }, [history, historyFilter]);

  return (
    <div className="wealth-page">
      <header className="wealth-header">
        <div>
          <Link className="wealth-back-link" href="/wealth">
            <ArrowLeft /> Back to Wealth
          </Link>
          <h1>Wealth History</h1>
          <p>Deposits, withdrawals, and realized profit/loss across your accounts</p>
        </div>

        <div className="wealth-filter-seg" role="tablist" aria-label="Filter history">
          {(["all", "withdraw", "deposit"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              className={historyFilter === tab ? "active" : ""}
              onClick={() => setHistoryFilter(tab)}
            >
              {tab === "all" ? "All" : tab === "withdraw" ? "Withdraw" : "Deposit"}
            </button>
          ))}
        </div>
      </header>

      {missingTable && (
        <div className="wealth-notice error" role="alert">
          <span>
            Tables <code>user_wealth_accounts</code> &amp; <code>user_wealth_history</code> are not set up in Supabase yet. Run the SQL migration first.
          </span>
        </div>
      )}

      <section className="wealth-panel">
        {filteredHistory.length > 0 ? (
          filteredHistory.map((item) => {
            const isWithdraw = item.action === "withdraw";
            const pnl = isWithdraw
              ? computeWithdrawPnl(item.capital_amount, item.received_amount)
              : null;
            return (
              <div className="wealth-history-row" key={item.id}>
                <span
                  className={`wealth-history-icon ${pnl ? pnl.tone : ""}`}
                  aria-hidden="true"
                >
                  {isWithdraw ? <ArrowUpRight /> : <ArrowDownLeft />}
                </span>
                <div className="wealth-history-meta">
                  <strong>
                    {item.account_name} · {isWithdraw ? "Withdraw" : "Deposit"}
                  </strong>
                  <small>
                    {historyDateFmt.format(new Date(item.created_at))}
                    {isWithdraw
                      ? ` · Capital ${formatCurrency(item.capital_amount)}`
                      : ""}
                    {item.note ? ` · ${item.note}` : ""}
                  </small>
                </div>
                <div className="wealth-history-right">
                  <b>{formatCurrency(isWithdraw ? item.received_amount : item.capital_amount)}</b>
                  {pnl ? (
                    <span className={`wealth-pnl-pill ${pnl.tone}`}>
                      {pnl.tone === "profit"
                        ? `Profit +${formatCurrency(pnl.profitLoss)} (+${pnl.percent}%)`
                        : pnl.tone === "loss"
                          ? `Loss −${formatCurrency(Math.abs(pnl.profitLoss))} (${pnl.percent}%)`
                          : "Break even"}
                    </span>
                  ) : (
                    <span className="wealth-pnl-pill even">Capital in</span>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="wealth-empty">
            <Wallet />
            <strong>No history yet</strong>
            <p>When you deposit capital or withdraw funds, profit/loss records will appear here.</p>
          </div>
        )}
      </section>
    </div>
  );
}
