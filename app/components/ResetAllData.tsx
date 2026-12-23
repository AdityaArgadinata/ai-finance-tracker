"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2, X } from "lucide-react";
import { resetAllTransactions } from "@/app/actions/account";
import { IosModal } from "@/app/components/IosModal";

export function ResetAllData() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleReset() {
    startTransition(async () => {
      try {
        const result = await resetAllTransactions();
        if (result.error) {
          setError(result.error);
          return;
        }
        setOpen(false);
        setError("");
        router.refresh();
      } catch {
        setError("Failed to reset transactions. Please try again.");
      }
    });
  }

  return (
    <>
      <section className="account-section">
        <div className="account-section-head">
          <div>
            <h2>Data management</h2>
            <p>Manage or clear your recorded transactions</p>
          </div>
        </div>
        <div className="account-reset-row">
          <div>
            <strong>Reset all data</strong>
            <small>Permanently remove all transactions recorded in your account.</small>
          </div>
          <button
            type="button"
            className="account-btn danger"
            onClick={() => {
              setError("");
              setOpen(true);
            }}
          >
            <Trash2 /> Reset all data
          </button>
        </div>
      </section>

      <IosModal
        open={open}
        data={open}
        canClose={!pending}
        onClose={() => setOpen(false)}
        ariaLabelledBy="reset-all-title"
      >
        {() => (
          <form className="delete-transaction-modal" onSubmit={(event) => { event.preventDefault(); handleReset(); }}>
            <header>
              <h2 id="reset-all-title">Reset all transactions?</h2>
              <button type="button" aria-label="Close" disabled={pending} onClick={() => setOpen(false)}><X /></button>
            </header>
            <p><strong>All your transactions</strong><span>Income and expenses</span>This action cannot be undone.</p>
            {error && <div className="account-reset-error" role="alert">{error}</div>}
            <div className="transaction-modal-actions">
              <button type="button" disabled={pending} onClick={() => setOpen(false)}>Cancel</button>
              <button type="submit" disabled={pending}>{pending ? "Resetting..." : "Reset transactions"}</button>
            </div>
          </form>
        )}
      </IosModal>
    </>
  );
}
