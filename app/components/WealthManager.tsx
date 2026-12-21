"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  createWealthAccount,
  deleteWealthAccount,
  depositWealth,
  updateWealthAccount,
  withdrawWealth,
} from "@/app/actions/wealth";
import { TransactionSubmitButton } from "@/app/components/TransactionSubmitButton";
import {
  computeWithdrawPnl,
  type WealthAccount,
  type WealthAccountType,
  type WealthHistoryEntry,
  type WealthSummary,
} from "@/lib/wealth";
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

export function WealthManager({
  accounts,
  history,
  summary,
  missingTable,
}: {
  accounts: WealthAccount[];
  history: WealthHistoryEntry[];
  summary: WealthSummary;
  missingTable: boolean;
}) {
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const [notice, setNotice] = useState<{ message: string; error?: boolean }>();

  // Create / Edit Account Modal
  const [accountModal, setAccountModal] = useState<WealthAccount | null | undefined>(undefined);
  const [accountType, setAccountType] = useState<WealthAccountType>("investment");

  // Top-up Modal
  const [depositing, setDepositing] = useState<WealthAccount | null>(null);

  // Withdraw Modal (with live Profit/Loss preview)
  const [withdrawing, setWithdrawing] = useState<WealthAccount | null>(null);
  const [withdrawMode, setWithdrawMode] = useState<"full" | "partial">("full");
  const [capitalInput, setCapitalInput] = useState("");
  const [receivedInput, setReceivedInput] = useState("");

  // Delete Modal
  const [deleting, setDeleting] = useState<WealthAccount | null>(null);

  const openAddAccount = () => {
    setAccountType("investment");
    setAccountModal(null);
  };

  const openEditAccount = (acc: WealthAccount) => {
    setAccountType(acc.type);
    setAccountModal(acc);
  };

  const openWithdraw = (acc: WealthAccount) => {
    setWithdrawing(acc);
    setWithdrawMode("full");
    setCapitalInput(String(acc.capital));
    setReceivedInput(String(acc.capital));
  };

  const filteredHistory = useMemo(() => {
    if (historyFilter === "all") return history;
    return history.filter((item) => item.action === historyFilter);
  }, [history, historyFilter]);

  const liveWithdrawPreview = useMemo(() => {
    if (!withdrawing) return null;
    const cap = withdrawMode === "full" ? withdrawing.capital : Number(capitalInput);
    const rec = Number(receivedInput);
    if (!Number.isFinite(cap) || cap <= 0 || !Number.isFinite(rec) || rec < 0) return null;
    return computeWithdrawPnl(cap, rec);
  }, [withdrawing, withdrawMode, capitalInput, receivedInput]);

  const pnlTone =
    summary.totalRealizedPnl > 0 ? "profit" : summary.totalRealizedPnl < 0 ? "loss" : "";

  return (
    <div className="wealth-page">
      <header className="wealth-header">
        <div>
          <h1>Wealth</h1>
          <p>Track capital across savings and investments, withdrawals, and realized profit/loss</p>
        </div>
        <button className="add-transaction" type="button" onClick={openAddAccount}>
          <Plus /> Add account
        </button>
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

      <section className="wealth-summary-grid" aria-label="Wealth overview">
        <article className="wealth-summary-card">
          <div className="wealth-summary-head">
            <span>Active capital</span>
            <i className="wealth-summary-icon">
              <PiggyBank />
            </i>
          </div>
          <strong>{formatCurrency(summary.activeCapital)}</strong>
          <small>
            Savings {formatCurrency(summary.savingsCapital)} · Invest {formatCurrency(summary.investmentCapital)}
          </small>
        </article>

        <article className="wealth-summary-card">
          <div className="wealth-summary-head">
            <span>Realized profit / loss</span>
            <i className={`wealth-summary-icon ${pnlTone}`}>
              {summary.totalRealizedPnl < 0 ? <TrendingDown /> : <TrendingUp />}
            </i>
          </div>
          <strong className={pnlTone}>
            {summary.totalRealizedPnl > 0 ? "+ " : summary.totalRealizedPnl < 0 ? "− " : ""}
            {formatCurrency(Math.abs(summary.totalRealizedPnl))}
          </strong>
          <small>
            {summary.withdrawCount === 0
              ? "No withdrawals recorded yet"
              : `From ${summary.withdrawCount} ${summary.withdrawCount === 1 ? "withdrawal" : "withdrawals"}`}
          </small>
        </article>

        <article className="wealth-summary-card">
          <div className="wealth-summary-head">
            <span>Total withdrawn</span>
            <i className="wealth-summary-icon">
              <Wallet />
            </i>
          </div>
          <strong>{formatCurrency(summary.totalWithdrawn)}</strong>
          <small>
            {summary.activeCount} active {summary.activeCount === 1 ? "account" : "accounts"}
          </small>
        </article>
      </section>

      <section className="wealth-main-grid">
        <div className="wealth-col">
          <div className="wealth-col-head">
            <div>
              <h2>Accounts</h2>
              <p>Total capital deposited per platform</p>
            </div>
          </div>

          <div className="wealth-panel">
            {accounts.length > 0 ? (
              accounts.map((acc) => {
                const isInvestment = acc.type === "investment";
                const accPnlTone =
                  acc.realized_pnl > 0 ? "profit" : acc.realized_pnl < 0 ? "loss" : "";
                return (
                  <article className="wealth-account-row" key={acc.id}>
                    <div className="wealth-account-top">
                      <span className={`wealth-account-icon ${acc.type}`} aria-hidden="true">
                        {isInvestment ? <TrendingUp /> : <Landmark />}
                      </span>
                      <div className="wealth-account-info">
                        <div className="wealth-account-title">
                          <strong>{acc.name}</strong>
                          <span className="wealth-type-badge">
                            {isInvestment ? "Investment" : "Savings"}
                          </span>
                        </div>
                        <small>
                          {acc.note || `Total deposited ${formatCurrency(acc.total_deposited)}`}
                        </small>
                      </div>
                      <div className="wealth-account-figures">
                        <strong>{formatCurrency(acc.capital)}</strong>
                        {acc.realized_pnl !== 0 ? (
                          <small className={accPnlTone}>
                            {acc.realized_pnl > 0 ? "Profit +" : "Loss −"}
                            {formatCurrency(Math.abs(acc.realized_pnl))}
                          </small>
                        ) : (
                          <small style={{ color: "#6b6b70" }}>Active capital</small>
                        )}
                      </div>
                    </div>

                    <div className="wealth-account-actions">
                      <div className="wealth-action-group">
                        <button
                          type="button"
                          className="wealth-row-btn"
                          onClick={() => setDepositing(acc)}
                        >
                          <Plus /> Top up
                        </button>
                        <button
                          type="button"
                          className="wealth-row-btn primary"
                          disabled={acc.capital <= 0}
                          onClick={() => openWithdraw(acc)}
                        >
                          <ArrowUpRight /> Withdraw
                        </button>
                      </div>
                      <div className="wealth-action-group">
                        <button
                          type="button"
                          className="wealth-icon-btn"
                          aria-label={`Edit ${acc.name}`}
                          onClick={() => openEditAccount(acc)}
                        >
                          <Pencil />
                        </button>
                        <button
                          type="button"
                          className="wealth-icon-btn danger"
                          aria-label={`Delete ${acc.name}`}
                          onClick={() => setDeleting(acc)}
                        >
                          <Trash2 />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="wealth-empty">
                <PiggyBank />
                <strong>No savings or investments yet</strong>
                <p>Add platforms like Gotrade or Superbank with your total capital to start tracking.</p>
              </div>
            )}
          </div>
        </div>

        <div className="wealth-col">
          <div className="wealth-col-head">
            <div>
              <h2>History</h2>
              <p>Deposits, withdrawals, and realized profit/loss</p>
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
          </div>

          <div className="wealth-panel">
            {filteredHistory.length > 0 ? (
              filteredHistory.map((item) => {
                const isWithdraw = item.action === "withdraw";
                const pnl = isWithdraw ? computeWithdrawPnl(item.capital_amount, item.received_amount) : null;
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
                          : item.note
                            ? ` · ${item.note}`
                            : ""}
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
          </div>
        </div>
      </section>

      {/* Add / Edit Account Modal */}
      {accountModal !== undefined && (
        <div className="transaction-modal" role="dialog" aria-modal="true" aria-labelledby="wealth-account-title">
          <form
            action={async (formData) => {
              setNotice(undefined);
              const result = accountModal
                ? await updateWealthAccount(formData)
                : await createWealthAccount(formData);
              if (result.error) {
                setNotice({ message: result.error, error: true });
                return;
              }
              setAccountModal(undefined);
              setNotice({ message: accountModal ? "Account updated." : "Account added." });
            }}
          >
            <header>
              <h2 id="wealth-account-title">{accountModal ? "Edit account" : "Add savings / investment"}</h2>
              <button type="button" aria-label="Close" onClick={() => setAccountModal(undefined)}>
                <X />
              </button>
            </header>

            {accountModal && <input type="hidden" name="id" value={accountModal.id} />}
            <input type="hidden" name="type" value={accountType} />

            <div className="wealth-seg-toggle" role="group" aria-label="Account type">
              <button
                type="button"
                className={accountType === "investment" ? "active" : ""}
                onClick={() => setAccountType("investment")}
              >
                Investment
              </button>
              <button
                type="button"
                className={accountType === "savings" ? "active" : ""}
                onClick={() => setAccountType("savings")}
              >
                Savings
              </button>
            </div>

            <label>
              <span>Platform / account name</span>
              <input
                required
                maxLength={80}
                name="name"
                placeholder="e.g. Gotrade, Superbank"
                defaultValue={accountModal?.name ?? ""}
              />
            </label>

            {!accountModal && (
              <label>
                <span>Total capital (IDR)</span>
                <input
                  required
                  min="1"
                  step="1"
                  type="number"
                  name="capital"
                  placeholder="e.g. 2000000"
                />
              </label>
            )}

            <label>
              <span>Note (optional)</span>
              <input
                maxLength={200}
                name="note"
                placeholder="e.g. US stocks, emergency fund"
                defaultValue={accountModal?.note ?? ""}
              />
            </label>

            <div className="transaction-modal-actions">
              <button type="button" onClick={() => setAccountModal(undefined)}>
                Cancel
              </button>
              <TransactionSubmitButton>
                {accountModal ? "Save changes" : "Save account"}
              </TransactionSubmitButton>
            </div>
          </form>
        </div>
      )}

      {/* Top Up Capital Modal */}
      {depositing && (
        <div className="transaction-modal" role="dialog" aria-modal="true" aria-labelledby="wealth-topup-title">
          <form
            action={async (formData) => {
              setNotice(undefined);
              const result = await depositWealth(formData);
              if (result.error) {
                setNotice({ message: result.error, error: true });
                return;
              }
              setDepositing(null);
              setNotice({ message: `Added capital to ${depositing.name}.` });
            }}
          >
            <header>
              <h2 id="wealth-topup-title">Top up capital</h2>
              <button type="button" aria-label="Close" onClick={() => setDepositing(null)}>
                <X />
              </button>
            </header>

            <div className="wealth-modal-info">
              <strong>{depositing.name}</strong>
              <span>Current active capital: {formatCurrency(depositing.capital)}</span>
            </div>

            <input type="hidden" name="id" value={depositing.id} />

            <label>
              <span>Additional capital (IDR)</span>
              <input required min="1" step="1" type="number" name="amount" placeholder="e.g. 500000" />
            </label>

            <label>
              <span>Note (optional)</span>
              <input maxLength={200} name="note" placeholder="e.g. Monthly DCA" />
            </label>

            <div className="transaction-modal-actions">
              <button type="button" onClick={() => setDepositing(null)}>
                Cancel
              </button>
              <TransactionSubmitButton>Add capital</TransactionSubmitButton>
            </div>
          </form>
        </div>
      )}

      {/* Withdraw Modal with Live Profit / Loss Calculation */}
      {withdrawing && (
        <div className="transaction-modal" role="dialog" aria-modal="true" aria-labelledby="wealth-withdraw-title">
          <form
            action={async (formData) => {
              setNotice(undefined);
              const result = await withdrawWealth(formData);
              if (result.error) {
                setNotice({ message: result.error, error: true });
                return;
              }
              setWithdrawing(null);
              setNotice({ message: `Withdrawal recorded for ${withdrawing.name}.` });
            }}
          >
            <header>
              <h2 id="wealth-withdraw-title">Withdraw funds</h2>
              <button type="button" aria-label="Close" onClick={() => setWithdrawing(null)}>
                <X />
              </button>
            </header>

            <div className="wealth-modal-info">
              <strong>{withdrawing.name}</strong>
              <span>Active capital: {formatCurrency(withdrawing.capital)}</span>
            </div>

            <input type="hidden" name="id" value={withdrawing.id} />
            <input type="hidden" name="mode" value={withdrawMode} />

            <div className="wealth-seg-toggle" style={{ marginTop: 12 }} role="group" aria-label="Withdraw mode">
              <button
                type="button"
                className={withdrawMode === "full" ? "active" : ""}
                onClick={() => {
                  setWithdrawMode("full");
                  setCapitalInput(String(withdrawing.capital));
                }}
              >
                Withdraw all
              </button>
              <button
                type="button"
                className={withdrawMode === "partial" ? "active" : ""}
                onClick={() => setWithdrawMode("partial")}
              >
                Partial
              </button>
            </div>

            {withdrawMode === "partial" && (
              <label>
                <span>Capital withdrawn (IDR)</span>
                <input
                  required
                  min="1"
                  max={withdrawing.capital}
                  step="1"
                  type="number"
                  name="capital_withdrawn"
                  value={capitalInput}
                  onChange={(event) => setCapitalInput(event.target.value)}
                />
              </label>
            )}

            <label>
              <span>Amount received (IDR)</span>
              <input
                required
                min="0"
                step="1"
                type="number"
                name="received_amount"
                placeholder="Enter actual withdrawn amount"
                value={receivedInput}
                onChange={(event) => setReceivedInput(event.target.value)}
              />
            </label>

            {liveWithdrawPreview && (
              <div className={`wealth-pnl-preview ${liveWithdrawPreview.tone}`}>
                <span>
                  {liveWithdrawPreview.tone === "profit"
                    ? "Estimated profit"
                    : liveWithdrawPreview.tone === "loss"
                      ? "Estimated loss"
                      : "Result"}
                </span>
                <strong>
                  {liveWithdrawPreview.tone === "profit"
                    ? `+${formatCurrency(liveWithdrawPreview.profitLoss)} (+${liveWithdrawPreview.percent}%)`
                    : liveWithdrawPreview.tone === "loss"
                      ? `−${formatCurrency(Math.abs(liveWithdrawPreview.profitLoss))} (${liveWithdrawPreview.percent}%)`
                      : "Break even (0%)"}
                </strong>
              </div>
            )}

            <label>
              <span>Note (optional)</span>
              <input maxLength={200} name="note" placeholder="e.g. Take profit" />
            </label>

            <div className="transaction-modal-actions">
              <button type="button" onClick={() => setWithdrawing(null)}>
                Cancel
              </button>
              <TransactionSubmitButton>Confirm withdraw</TransactionSubmitButton>
            </div>
          </form>
        </div>
      )}

      {/* Delete Account Modal */}
      {deleting && (
        <div className="transaction-modal" role="dialog" aria-modal="true" aria-labelledby="wealth-delete-title">
          <form
            className="delete-transaction-modal"
            action={async (formData) => {
              setNotice(undefined);
              const result = await deleteWealthAccount(formData);
              if (result.error) {
                setNotice({ message: result.error, error: true });
                return;
              }
              setDeleting(null);
              setNotice({ message: `Deleted ${deleting.name}.` });
            }}
          >
            <header>
              <h2 id="wealth-delete-title">Delete account?</h2>
              <button type="button" aria-label="Close" onClick={() => setDeleting(null)}>
                <X />
              </button>
            </header>
            <p>
              <strong>{deleting.name}</strong>
              <span>Active capital: {formatCurrency(deleting.capital)}</span>
              This will also remove its deposit and withdrawal history.
            </p>
            <input type="hidden" name="id" value={deleting.id} />
            <div className="transaction-modal-actions">
              <button type="button" onClick={() => setDeleting(null)}>
                Cancel
              </button>
              <TransactionSubmitButton>Delete account</TransactionSubmitButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
