"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Wallet } from "lucide-react";
import { resetTotalBalanceOffset, updateTotalBalance } from "@/app/actions/account";
import { RupiahInput } from "@/app/components/CustomSelect";
import { formatCurrency } from "@/lib/utils";

export function TotalBalanceSetting({
  currentBalance,
  balanceOffset,
}: {
  currentBalance: number;
  balanceOffset: number;
}) {
  const router = useRouter();
  const [inputValue, setInputValue] = useState(String(Math.max(0, Math.round(currentBalance))));
  const [notice, setNotice] = useState<{ message: string; error?: boolean }>();
  const [pending, startTransition] = useTransition();

  const parsedInput = inputValue ? Number(inputValue) : NaN;
  const delta = Number.isFinite(parsedInput) ? parsedInput - currentBalance : 0;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setNotice(undefined);
    startTransition(async () => {
      const result = await updateTotalBalance(formData);
      if (result.error) {
        setNotice({ message: result.error, error: true });
        return;
      }
      setNotice({ message: "Total balance updated." });
      router.refresh();
    });
  }

  function handleResetOffset() {
    setNotice(undefined);
    startTransition(async () => {
      const result = await resetTotalBalanceOffset();
      if (result.error) {
        setNotice({ message: result.error, error: true });
        return;
      }
      const nextRaw = Math.max(0, Math.round(currentBalance - balanceOffset));
      setInputValue(String(nextRaw));
      setNotice({ message: "Balance synced back to transactions." });
      router.refresh();
    });
  }

  return (
    <article className="account-balance-card">
      <header>
        <div>
          <span>Balance</span>
          <h2>Total balance</h2>
          <p>Set your actual current balance. Future income and expenses will update from this amount without adding fake transactions.</p>
        </div>
        <i className="account-balance-icon" aria-hidden="true">
          <Wallet />
        </i>
      </header>

      <div className="account-balance-current">
        <span>Current balance</span>
        <strong>{formatCurrency(currentBalance)}</strong>
        {balanceOffset !== 0 && (
          <small>
            Includes manual adjustment of {balanceOffset > 0 ? "+" : "−"}
            {formatCurrency(Math.abs(balanceOffset))}
          </small>
        )}
      </div>

      <form className="account-balance-form" onSubmit={handleSubmit}>
        <div className="account-balance-input-wrap">
          <RupiahInput
            name="balance"
            value={inputValue}
            onChange={setInputValue}
            placeholder="0"
          />
          {Number.isFinite(parsedInput) && delta !== 0 && (
            <small className={`account-balance-delta ${delta > 0 ? "positive" : "negative"}`}>
              Change: {delta > 0 ? "+" : "−"}
              {formatCurrency(Math.abs(delta))}
            </small>
          )}
        </div>

        <div className="account-balance-actions">
          <button type="submit" className="account-balance-save" disabled={pending}>
            {pending ? "Saving…" : "Save balance"}
          </button>
          {balanceOffset !== 0 && (
            <button
              type="button"
              className="account-balance-reset"
              disabled={pending}
              onClick={handleResetOffset}
            >
              <RotateCcw /> Reset
            </button>
          )}
        </div>
      </form>

      {notice && (
        <p className={`account-balance-notice${notice.error ? " error" : ""}`} role="status">
          {notice.message}
        </p>
      )}
    </article>
  );
}
