"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Trash2, Wallet, X } from "lucide-react";
import { deleteWealthHistoryEntry } from "@/app/actions/wealth";
import { IosModal } from "@/app/components/IosModal";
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

const isMoveCashEntry = (entry: WealthHistoryEntry) =>
  entry.action === "deposit" &&
  /^(Transferred from Total balance|From Total balance · )/i.test(entry.note ?? "");

export function WealthHistoryView({
  history,
  missingTable,
}: {
  history: WealthHistoryEntry[];
  missingTable: boolean;
}) {
  const router = useRouter();
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const [deleting, setDeleting] = useState<WealthHistoryEntry | null>(null);
  const [notice, setNotice] = useState<{ message: string; error?: boolean }>();
  const [pending, startTransition] = useTransition();

  const filteredHistory = useMemo(() => {
    if (historyFilter === "all") return history;
    return history.filter((item) => item.action === historyFilter);
  }, [history, historyFilter]);

  function handleConfirmDelete(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deleting) return;
    const formData = new FormData(event.currentTarget);
    setNotice(undefined);
    startTransition(async () => {
      const result = await deleteWealthHistoryEntry(formData);
      if (result.error) {
        setNotice({ message: result.error, error: true });
        return;
      }
      const label = deleting.action === "deposit" ? "Deposit" : "Withdrawal";
      setDeleting(null);
      setNotice({ message: `${label} entry deleted and balance updated.` });
      router.refresh();
    });
  }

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

      {notice && (
        <div className={`wealth-notice${notice.error ? " error" : ""}`} role="status">
          <span>{notice.message}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice(undefined)}>
            <X />
          </button>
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
                <button
                  type="button"
                  className="wealth-icon-btn danger wealth-history-delete"
                  aria-label={`Delete ${item.account_name} ${item.action}`}
                  onClick={() => setDeleting(item)}
                >
                  <Trash2 />
                </button>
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

      <IosModal
        open={Boolean(deleting)}
        data={deleting}
        canClose={!pending}
        onClose={() => setDeleting(null)}
        ariaLabelledBy="wealth-history-delete-title"
      >
        {(currentDeleting) =>
          currentDeleting ? (
            <form className="delete-transaction-modal" onSubmit={handleConfirmDelete}>
              <header>
                <h2 id="wealth-history-delete-title">Delete history entry?</h2>
                <button
                  type="button"
                  aria-label="Close"
                  disabled={pending}
                  onClick={() => setDeleting(null)}
                >
                  <X />
                </button>
              </header>
              <p>
                <strong>
                  {currentDeleting.account_name} · {currentDeleting.action === "deposit" ? "Deposit" : "Withdraw"}
                </strong>
                <span>
                  {formatCurrency(
                    currentDeleting.action === "withdraw"
                      ? currentDeleting.received_amount
                      : currentDeleting.capital_amount,
                  )}
                </span>
                {currentDeleting.action === "deposit"
                  ? isMoveCashEntry(currentDeleting)
                    ? `Capital of ${formatCurrency(currentDeleting.capital_amount)} will be deducted from ${currentDeleting.account_name} and returned to your Total balance.`
                    : `Capital of ${formatCurrency(currentDeleting.capital_amount)} will be deducted from ${currentDeleting.account_name}.`
                  : `Capital of ${formatCurrency(currentDeleting.capital_amount)} will be restored to ${currentDeleting.account_name} and realized P/L will be reverted.`}
              </p>
              <input type="hidden" name="id" value={currentDeleting.id} />
              <div className="transaction-modal-actions">
                <button type="button" disabled={pending} onClick={() => setDeleting(null)}>
                  Cancel
                </button>
                <button type="submit" disabled={pending}>
                  {pending ? "Deleting…" : "Delete & revert"}
                </button>
              </div>
            </form>
          ) : null
        }
      </IosModal>
    </div>
  );
}
