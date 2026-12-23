"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Landmark, TrendingUp, X } from "lucide-react";
import { transferBalanceToWealth } from "@/app/actions/wealth";
import { CustomSelect, RupiahInput, type SelectOption } from "@/app/components/CustomSelect";
import { getWealthPlatform, type WealthAccountType } from "@/lib/wealth";
import { formatCurrency } from "@/lib/utils";

type WealthTarget = {
  id: number;
  name: string;
  type: WealthAccountType;
  capital: number;
};

function AccountLogoSmall({ name, type }: { name: string; type: WealthAccountType }) {
  const platform = getWealthPlatform(name);
  if (platform?.logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={platform.logo} alt="" className="move-wealth-logo" width={20} height={20} />
    );
  }
  return type === "investment" ? <TrendingUp size={15} /> : <Landmark size={15} />;
}

export function MoveToWealthButton({
  accounts,
  totalBalance,
}: {
  accounts: WealthTarget[];
  totalBalance: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(accounts[0] ? String(accounts[0].id) : "");
  const [amountInput, setAmountInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const options = useMemo<SelectOption[]>(
    () =>
      accounts.map((acc) => ({
        value: String(acc.id),
        label: `${acc.name} (${formatCurrency(acc.capital)})`,
        icon: <AccountLogoSmall name={acc.name} type={acc.type} />,
      })),
    [accounts],
  );

  const selectedAccount = accounts.find((acc) => String(acc.id) === selectedId) ?? accounts[0];
  const parsedAmount = amountInput ? Number(amountInput) : 0;
  const isValidAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const remainingBalance = totalBalance - parsedAmount;
  const nextAccountCapital = (selectedAccount?.capital ?? 0) + parsedAmount;

  function openModal() {
    setSelectedId(accounts[0] ? String(accounts[0].id) : "");
    setAmountInput("");
    setNoteInput("");
    setError("");
    setOpen(true);
  }

  function applyPercent(ratio: number) {
    if (totalBalance <= 0) return;
    const val = ratio === 1 ? Math.floor(totalBalance) : Math.round(totalBalance * ratio);
    if (val > 0) setAmountInput(String(val));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAccount) return;
    if (!isValidAmount) {
      setError("Please enter an amount greater than 0.");
      return;
    }
    const formData = new FormData(event.currentTarget);
    setError("");
    startTransition(async () => {
      const result = await transferBalanceToWealth(formData);
      if (result.error) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  if (accounts.length === 0) {
    return (
      <Link className="dash-move-wealth-btn" href="/wealth">
        Move cash <ArrowRight />
      </Link>
    );
  }

  return (
    <>
      <button type="button" className="dash-move-wealth-btn" onClick={openModal}>
        Move cash <ArrowRight />
      </button>

      {open && (
        <div
          className="transaction-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="move-wealth-title"
          onClick={(event) => {
            if (event.target === event.currentTarget && !pending) setOpen(false);
          }}
        >
          <form onSubmit={handleSubmit}>
            <header>
              <h2 id="move-wealth-title">Move cash</h2>
              <button
                type="button"
                aria-label="Close"
                disabled={pending}
                onClick={() => setOpen(false)}
              >
                <X />
              </button>
            </header>

            <div className="move-wealth-summary">
              <span>Available Total balance</span>
              <strong>{formatCurrency(totalBalance)}</strong>
            </div>

            <div className="oy-field">
              <span className="oy-field-label">Destination account</span>
              <CustomSelect
                name="account_id"
                value={selectedAccount ? String(selectedAccount.id) : ""}
                options={options}
                ariaLabel="Destination Wealth account"
                onChange={setSelectedId}
              />
            </div>

            <label>
              <span>Amount</span>
              <RupiahInput
                name="amount"
                value={amountInput}
                onChange={setAmountInput}
                placeholder="500.000"
              />
            </label>

            {totalBalance > 0 && (
              <div className="move-wealth-presets" role="group" aria-label="Quick amount">
                <button type="button" onClick={() => applyPercent(0.25)}>
                  25%
                </button>
                <button type="button" onClick={() => applyPercent(0.5)}>
                  50%
                </button>
                <button type="button" onClick={() => applyPercent(1)}>
                  All
                </button>
              </div>
            )}

            <label>
              <span>Note (optional)</span>
              <input
                maxLength={200}
                name="note"
                value={noteInput}
                onChange={(event) => setNoteInput(event.target.value)}
                placeholder="e.g. Monthly savings"
              />
            </label>

            {isValidAmount && selectedAccount && (
              <div className="move-wealth-preview">
                <div>
                  <span>Remaining balance</span>
                  <strong className={remainingBalance < 0 ? "negative" : ""}>
                    {formatCurrency(remainingBalance)}
                  </strong>
                </div>
                <div>
                  <span>New {selectedAccount.name} capital</span>
                  <strong className="positive">{formatCurrency(nextAccountCapital)}</strong>
                </div>
              </div>
            )}

            {error && (
              <p className="move-wealth-error" role="alert">
                {error}
              </p>
            )}

            <div className="transaction-modal-actions">
              <button type="button" disabled={pending} onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button type="submit" disabled={pending || !isValidAmount}>
                {pending ? "Moving…" : "Move funds"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
