"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  History,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  RotateCcw,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  resetTotalBalanceOffset,
  updatePrimaryBank,
  updateTotalBalance,
} from "@/app/actions/account";
import {
  createWealthAccount,
  deleteWealthAccount,
  depositWealth,
  updateWealthAccount,
  withdrawWealth,
} from "@/app/actions/wealth";
import { TransactionSubmitButton } from "@/app/components/TransactionSubmitButton";
import { IosModal } from "@/app/components/IosModal";
import {
  PRIMARY_BANKS,
  computeWithdrawPnl,
  getPlatformsByType,
  getPrimaryBank,
  getWealthCardTheme,
  getWealthPlatform,
  type PrimaryBankId,
  type WealthAccount,
  type WealthAccountType,
  type WealthSummary,
} from "@/lib/wealth";
import { formatCurrency } from "@/lib/utils";

function formatDigitsToIdr(digits: string): string {
  const cleaned = digits.replace(/\D/g, "");
  if (!cleaned) return "";
  return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function MoneyInput({
  name,
  value,
  onChange,
  placeholder,
  required = true,
  allowZero = false,
  max,
}: {
  name: string;
  value: string;
  onChange: (digits: string) => void;
  placeholder: string;
  required?: boolean;
  allowZero?: boolean;
  max?: number;
}) {
  const numericValue = value ? Number(value) : NaN;
  const isInvalidMax = typeof max === "number" && Number.isFinite(numericValue) && numericValue > max;
  const isInvalidMin = !allowZero && value !== "" && Number(value) <= 0;

  return (
    <div className={`wealth-money-input${isInvalidMax || isInvalidMin ? " invalid" : ""}`}>
      <span className="wealth-money-prefix" aria-hidden="true">
        Rp
      </span>
      <input type="hidden" name={name} value={value} />
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        required={required}
        placeholder={placeholder}
        value={formatDigitsToIdr(value)}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, "");
          onChange(digits);
        }}
      />
    </div>
  );
}

function PlatformAvatar({
  name,
  type,
  size = "md",
}: {
  name: string;
  type: WealthAccountType;
  size?: "sm" | "md";
}) {
  const platform = getWealthPlatform(name);
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const showImage = Boolean(platform?.logo && failedLogo !== platform.logo);

  return (
    <span
      className={`wealth-account-icon ${type} size-${size}${showImage ? " has-logo" : ""}`}
      aria-hidden="true"
    >
      {showImage && platform ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={platform.logo}
          alt={platform.name}
          className="wealth-platform-img"
          onError={() => setFailedLogo(platform.logo)}
        />
      ) : type === "investment" ? (
        <TrendingUp />
      ) : (
        <Landmark />
      )}
    </span>
  );
}

export function WealthManager({
  accounts,
  summary,
  missingTable,
  mainBalance,
  balanceOffset,
  primaryBank,
}: {
  accounts: WealthAccount[];
  summary: WealthSummary;
  missingTable: boolean;
  mainBalance: number;
  balanceOffset: number;
  primaryBank: PrimaryBankId;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<{ message: string; error?: boolean }>();

  // Main Balance Bank Card Modal
  const [mainBankModalOpen, setMainBankModalOpen] = useState(false);
  const [pickedBank, setPickedBank] = useState<PrimaryBankId>(primaryBank);
  const [mainBalanceInput, setMainBalanceInput] = useState(
    String(Math.max(0, Math.round(mainBalance))),
  );
  const [savingBank, startSavingBank] = useTransition();
  const activeBank = getPrimaryBank(primaryBank);
  const parsedMainBalance = mainBalanceInput ? Number(mainBalanceInput) : NaN;
  const mainBalanceDelta = Number.isFinite(parsedMainBalance) ? parsedMainBalance - mainBalance : 0;

  // Account Detail Modal (opened when clicking a bank card)
  const [selectedAccount, setSelectedAccount] = useState<WealthAccount | null>(null);

  // Create / Edit Account Modal
  const [accountModal, setAccountModal] = useState<WealthAccount | null | undefined>(undefined);
  const [accountType, setAccountType] = useState<WealthAccountType>("investment");
  const [selectedPlatform, setSelectedPlatform] = useState<string>("Gotrade");
  const [platformDropdownOpen, setPlatformDropdownOpen] = useState(false);
  const [createCapitalInput, setCreateCapitalInput] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Top-up Modal
  const [depositing, setDepositing] = useState<WealthAccount | null>(null);
  const [topupAmountInput, setTopupAmountInput] = useState("");

  // Withdraw Modal (with live Profit/Loss preview)
  const [withdrawing, setWithdrawing] = useState<WealthAccount | null>(null);
  const [withdrawMode, setWithdrawMode] = useState<"full" | "partial">("full");
  const [capitalInput, setCapitalInput] = useState("");
  const [receivedInput, setReceivedInput] = useState("");

  // Delete Modal
  const [deleting, setDeleting] = useState<WealthAccount | null>(null);

  useEffect(() => {
    if (!platformDropdownOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setPlatformDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPlatformDropdownOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [platformDropdownOpen]);

  const openAddAccount = () => {
    setAccountType("investment");
    setSelectedPlatform(getPlatformsByType("investment")[0]?.name ?? "Gotrade");
    setPlatformDropdownOpen(false);
    setCreateCapitalInput("");
    setAccountModal(null);
  };

  const openEditAccount = (acc: WealthAccount) => {
    const options = getPlatformsByType(acc.type);
    const matched = options.find((item) => item.name.toLowerCase() === acc.name.toLowerCase());
    setAccountType(acc.type);
    setSelectedPlatform(matched?.name ?? options[0]?.name ?? acc.name);
    setPlatformDropdownOpen(false);
    setAccountModal(acc);
  };

  const openTopup = (acc: WealthAccount) => {
    setTopupAmountInput("");
    setDepositing(acc);
  };

  const handleSelectAccountType = (nextType: WealthAccountType) => {
    setAccountType(nextType);
    const options = getPlatformsByType(nextType);
    if (!options.some((item) => item.name === selectedPlatform)) {
      setSelectedPlatform(options[0]?.name ?? "");
    }
    setPlatformDropdownOpen(false);
  };

  const platformOptions = useMemo(() => getPlatformsByType(accountType), [accountType]);

  const openWithdraw = (acc: WealthAccount) => {
    setWithdrawing(acc);
    setWithdrawMode("full");
    setCapitalInput(String(acc.capital));
    setReceivedInput(String(acc.capital));
  };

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
        <div className="wealth-header-actions">
          <Link className="wealth-history-link" href="/wealth/history">
            <History /> History
          </Link>
          <button className="add-transaction" type="button" onClick={openAddAccount}>
            <Plus /> Add account
          </button>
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

      <section className="wealth-summary-grid" aria-label="Wealth overview">
        <div className="wealth-summary-item">
          <span>Active capital</span>
          <strong>{formatCurrency(summary.activeCapital + mainBalance)}</strong>
          <small>
            Main {formatCurrency(mainBalance)} · Savings {formatCurrency(summary.savingsCapital)} · Invest {formatCurrency(summary.investmentCapital)}
          </small>
        </div>

        <div className="wealth-summary-item">
          <span>Realized profit / loss</span>
          <strong className={pnlTone}>
            {summary.totalRealizedPnl > 0 ? "+ " : summary.totalRealizedPnl < 0 ? "− " : ""}
            {formatCurrency(Math.abs(summary.totalRealizedPnl))}
          </strong>
          <small>
            {summary.withdrawCount === 0
              ? "No withdrawals recorded yet"
              : `From ${summary.withdrawCount} ${summary.withdrawCount === 1 ? "withdrawal" : "withdrawals"}`}
          </small>
        </div>

        <div className="wealth-summary-item">
          <span>Total withdrawn</span>
          <strong>{formatCurrency(summary.totalWithdrawn)}</strong>
          <small>
            {summary.activeCount} active {summary.activeCount === 1 ? "account" : "accounts"}
          </small>
        </div>
      </section>

      <section className="wealth-col">
        <div className="wealth-col-head">
          <div>
            <h2>Main balance</h2>
            <p>Primary cash balance synced with Dashboard — click card to choose bank</p>
          </div>
        </div>

        <div className="wealth-cards-grid">
          <button
            type="button"
            className={`wealth-bank-card ${activeBank ? `tone-${activeBank.cardTone}` : "tone-white"}`}
            style={activeBank ? { background: activeBank.cardBg } : undefined}
            onClick={() => {
              setPickedBank(primaryBank);
              setMainBalanceInput(String(Math.max(0, Math.round(mainBalance))));
              setMainBankModalOpen(true);
            }}
          >
            <div className="wealth-card-top">
              <div className="wealth-card-brand">
                <span
                  className={`wealth-account-icon${activeBank ? ` has-logo logo-${activeBank.logoFit}` : " default-bank"}`}
                  aria-hidden="true"
                >
                  {activeBank ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeBank.logo}
                      alt={activeBank.name}
                      className={`wealth-platform-img fit-${activeBank.logoFit}`}
                    />
                  ) : (
                    <Wallet />
                  )}
                </span>
                <strong>{activeBank ? activeBank.name : "Total balance"}</strong>
              </div>
              <span className="wealth-card-pill">Main balance</span>
            </div>

            <div className="wealth-card-mid">
              <span className="wealth-card-chip" aria-hidden="true">
                <span className="chip-h" />
                <span className="chip-v" />
              </span>
            </div>

            <div className="wealth-card-bottom">
              <div className="wealth-card-balance">
                <small>{activeBank ? "Total balance" : "Tap to choose bank"}</small>
                <strong>{formatCurrency(mainBalance)}</strong>
              </div>
            </div>
          </button>
        </div>
      </section>

      <section className="wealth-col">
        <div className="wealth-col-head">
          <div>
            <h2>Accounts</h2>
            <p>Click any card to top up, withdraw, edit, or delete</p>
          </div>
        </div>

        {accounts.length > 0 ? (
          <div className="wealth-cards-grid">
            {accounts.map((acc) => {
              const isInvestment = acc.type === "investment";
              const theme = getWealthCardTheme(acc.name, acc.type);
              const badgeText =
                acc.realized_pnl > 0
                  ? `Profit +${formatCurrency(acc.realized_pnl)}`
                  : acc.realized_pnl < 0
                    ? `Loss −${formatCurrency(Math.abs(acc.realized_pnl))}`
                    : isInvestment
                      ? "Investment"
                      : "Savings";
              return (
                <button
                  type="button"
                  className={`wealth-bank-card tone-${theme.cardTone}`}
                  style={{ background: theme.cardBg }}
                  key={acc.id}
                  onClick={() => setSelectedAccount(acc)}
                >
                  <div className="wealth-card-top">
                    <div className="wealth-card-brand">
                      <PlatformAvatar name={acc.name} type={acc.type} />
                      <strong>{acc.name}</strong>
                    </div>
                    <span className="wealth-card-pill">{badgeText}</span>
                  </div>

                  <div className="wealth-card-mid">
                    <span className="wealth-card-chip" aria-hidden="true">
                      <span className="chip-h" />
                      <span className="chip-v" />
                    </span>
                  </div>

                  <div className="wealth-card-bottom">
                    <div className="wealth-card-balance">
                      <small>{acc.note || "Active capital"}</small>
                      <strong>{formatCurrency(acc.capital)}</strong>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="wealth-panel">
            <div className="wealth-empty">
              <PiggyBank />
              <strong>No savings or investments yet</strong>
              <p>Add platforms like Gotrade, Stockbit, or Superbank with your total capital to start tracking.</p>
            </div>
          </div>
        )}
      </section>

      {/* Main Balance Bank Picker Modal */}
      <IosModal
        open={mainBankModalOpen}
        data={mainBankModalOpen}
        canClose={!savingBank}
        onClose={() => setMainBankModalOpen(false)}
        ariaLabelledBy="wealth-main-bank-title"
      >
        {() => (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setNotice(undefined);
              startSavingBank(async () => {
                if (Number.isFinite(parsedMainBalance) && parsedMainBalance !== mainBalance) {
                  const balanceData = new FormData();
                  balanceData.set("balance", String(Math.round(parsedMainBalance)));
                  const balRes = await updateTotalBalance(balanceData);
                  if (balRes.error) {
                    setNotice({ message: balRes.error, error: true });
                    return;
                  }
                }
                if (pickedBank !== primaryBank) {
                  const bankData = new FormData();
                  bankData.set("bank", pickedBank);
                  const bankRes = await updatePrimaryBank(bankData);
                  if (bankRes.error) {
                    setNotice({ message: bankRes.error, error: true });
                    return;
                  }
                }
                setMainBankModalOpen(false);
                setNotice({ message: "Main balance card updated." });
                router.refresh();
              });
            }}
          >
            <header>
              <h2 id="wealth-main-bank-title">Main balance card</h2>
              <button
                type="button"
                aria-label="Close"
                disabled={savingBank}
                onClick={() => setMainBankModalOpen(false)}
              >
                <X />
              </button>
            </header>

            <div className="wealth-modal-info">
              <strong>{formatCurrency(mainBalance)}</strong>
              <span>
                {balanceOffset !== 0
                  ? `Includes manual adjustment of ${balanceOffset > 0 ? "+" : "−"}${formatCurrency(Math.abs(balanceOffset))}`
                  : "Synced with your Dashboard Total balance"}
              </span>
            </div>

            <label>
              <span>Total balance</span>
              <MoneyInput
                name="balance"
                value={mainBalanceInput}
                onChange={setMainBalanceInput}
                placeholder="0"
                allowZero
              />
            </label>

            {Number.isFinite(parsedMainBalance) && mainBalanceDelta !== 0 && (
              <div className={`wealth-pnl-preview ${mainBalanceDelta > 0 ? "profit" : "loss"}`}>
                <span>Balance change</span>
                <strong>
                  {mainBalanceDelta > 0 ? "+" : "−"}
                  {formatCurrency(Math.abs(mainBalanceDelta))}
                </strong>
              </div>
            )}

            <div className="wealth-field">
              <span className="wealth-field-label">Choose bank style (optional)</span>
              <div className="wealth-bank-picker" role="radiogroup" aria-label="Choose bank">
                <button
                  type="button"
                  role="radio"
                  aria-checked={pickedBank === ""}
                  className={`wealth-bank-option${pickedBank === "" ? " active" : ""}`}
                  onClick={() => setPickedBank("")}
                >
                  <span className="wealth-bank-swatch white">
                    <Wallet />
                  </span>
                  <div className="wealth-bank-option-meta">
                    <strong>Default</strong>
                  </div>
                  {pickedBank === "" && <Check className="wealth-dropdown-check" />}
                </button>

                {PRIMARY_BANKS.map((bank) => {
                  const selected = pickedBank === bank.id;
                  return (
                    <button
                      key={bank.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`wealth-bank-option${selected ? " active" : ""}`}
                      onClick={() => setPickedBank(bank.id)}
                    >
                      <span
                        className={`wealth-bank-swatch fit-${bank.logoFit}`}
                        style={{ background: bank.logoFit === "contain" ? "#ffffff" : bank.cardBg }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={bank.logo}
                          alt={bank.name}
                          className={`wealth-platform-img fit-${bank.logoFit}`}
                        />
                      </span>
                      <div className="wealth-bank-option-meta">
                        <strong>{bank.name}</strong>
                      </div>
                      {selected && <Check className="wealth-dropdown-check" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {balanceOffset !== 0 && (
              <div className="wealth-detail-secondary" style={{ marginTop: 14 }}>
                <button
                  type="button"
                  className="wealth-detail-link"
                  disabled={savingBank}
                  onClick={() => {
                    setNotice(undefined);
                    startSavingBank(async () => {
                      const res = await resetTotalBalanceOffset();
                      if (res.error) {
                        setNotice({ message: res.error, error: true });
                        return;
                      }
                      setMainBankModalOpen(false);
                      setNotice({ message: "Balance synced back to transactions." });
                      router.refresh();
                    });
                  }}
                >
                  <RotateCcw /> Reset to transaction sum
                </button>
              </div>
            )}

            <div className="transaction-modal-actions">
              <button
                type="button"
                disabled={savingBank}
                onClick={() => setMainBankModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" disabled={savingBank}>
                {savingBank ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
        )}
      </IosModal>

      {/* Account Detail Modal */}
      <IosModal
        open={Boolean(selectedAccount)}
        data={selectedAccount}
        onClose={() => setSelectedAccount(null)}
        ariaLabelledBy="wealth-detail-title"
      >
        {(currentAccount) =>
          currentAccount ? (
            <div className="wealth-detail-sheet">
              <header>
                <div className="wealth-detail-brand">
                  <PlatformAvatar name={currentAccount.name} type={currentAccount.type} />
                  <div>
                    <h2 id="wealth-detail-title">{currentAccount.name}</h2>
                    <span>
                      {currentAccount.type === "investment" ? "Investment" : "Savings"}
                      {currentAccount.note ? ` · ${currentAccount.note}` : ""}
                    </span>
                  </div>
                </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSelectedAccount(null)}
              >
                <X />
              </button>
            </header>

            <div className="wealth-detail-stats">
              <div className="wealth-detail-stat">
                <span>Active capital</span>
                <strong>{formatCurrency(currentAccount.capital)}</strong>
              </div>
              <div className="wealth-detail-stat">
                <span>Realized P/L</span>
                <strong
                  className={
                    currentAccount.realized_pnl > 0
                      ? "profit"
                      : currentAccount.realized_pnl < 0
                        ? "loss"
                        : ""
                  }
                >
                  {currentAccount.realized_pnl > 0
                    ? `+${formatCurrency(currentAccount.realized_pnl)}`
                    : currentAccount.realized_pnl < 0
                      ? `−${formatCurrency(Math.abs(currentAccount.realized_pnl))}`
                      : formatCurrency(0)}
                </strong>
              </div>
              <div className="wealth-detail-stat">
                <span>Total deposited</span>
                <strong>{formatCurrency(currentAccount.total_deposited)}</strong>
              </div>
              <div className="wealth-detail-stat">
                <span>Total withdrawn</span>
                <strong>{formatCurrency(currentAccount.total_withdrawn)}</strong>
              </div>
            </div>

            <div className="wealth-detail-primary">
              <button
                type="button"
                className="wealth-detail-btn"
                onClick={() => {
                  const target = currentAccount;
                  setSelectedAccount(null);
                  openTopup(target);
                }}
              >
                <Plus /> Top up
              </button>
              <button
                type="button"
                className="wealth-detail-btn primary"
                disabled={currentAccount.capital <= 0}
                onClick={() => {
                  const target = currentAccount;
                  setSelectedAccount(null);
                  openWithdraw(target);
                }}
              >
                <ArrowUpRight /> Withdraw
              </button>
            </div>

            <div className="wealth-detail-secondary">
              <button
                type="button"
                className="wealth-detail-link"
                onClick={() => {
                  const target = currentAccount;
                  setSelectedAccount(null);
                  openEditAccount(target);
                }}
              >
                <Pencil /> Edit account
              </button>
              <button
                type="button"
                className="wealth-detail-delete"
                aria-label={`Delete ${currentAccount.name}`}
                onClick={() => {
                  const target = currentAccount;
                  setSelectedAccount(null);
                  setDeleting(target);
                }}
              >
                <Trash2 /> Delete
              </button>
            </div>
          </div>
          ) : null
        }
      </IosModal>

      {/* Add / Edit Account Modal */}
      <IosModal
        open={accountModal !== undefined}
        data={accountModal}
        onClose={() => setAccountModal(undefined)}
        ariaLabelledBy="wealth-account-title"
      >
        {(currentAccountModal) => (
          <form
            action={async (formData) => {
              setNotice(undefined);
              const result = currentAccountModal
                ? await updateWealthAccount(formData)
                : await createWealthAccount(formData);
              if (result.error) {
                setNotice({ message: result.error, error: true });
                return;
              }
              setAccountModal(undefined);
              setNotice({ message: currentAccountModal ? "Account updated." : "Account added." });
            }}
          >
            <header>
              <h2 id="wealth-account-title">{currentAccountModal ? "Edit account" : "Add savings / investment"}</h2>
              <button type="button" aria-label="Close" onClick={() => setAccountModal(undefined)}>
                <X />
              </button>
            </header>

            {currentAccountModal && <input type="hidden" name="id" value={currentAccountModal.id} />}
            <input type="hidden" name="type" value={accountType} />
            <input type="hidden" name="name" value={selectedPlatform} />

            <div className="wealth-seg-toggle" role="group" aria-label="Account type">
              <button
                type="button"
                className={accountType === "investment" ? "active" : ""}
                onClick={() => handleSelectAccountType("investment")}
              >
                Investment
              </button>
              <button
                type="button"
                className={accountType === "savings" ? "active" : ""}
                onClick={() => handleSelectAccountType("savings")}
              >
                Savings
              </button>
            </div>

            <div className="wealth-field">
              <span className="wealth-field-label">Platform</span>
              <div className="wealth-dropdown" ref={dropdownRef}>
                <button
                  type="button"
                  className={`wealth-dropdown-trigger${platformDropdownOpen ? " open" : ""}`}
                  aria-haspopup="listbox"
                  aria-expanded={platformDropdownOpen}
                  onClick={() => setPlatformDropdownOpen((prev) => !prev)}
                >
                  <span className="wealth-dropdown-value">
                    <PlatformAvatar name={selectedPlatform} type={accountType} size="sm" />
                    <span>{selectedPlatform}</span>
                  </span>
                  <ChevronDown className="wealth-dropdown-chevron" />
                </button>

                {platformDropdownOpen && (
                  <div className="wealth-dropdown-menu" role="listbox" aria-label="Select platform">
                    {platformOptions.map((option) => {
                      const active = option.name === selectedPlatform;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          className={`wealth-dropdown-option${active ? " active" : ""}`}
                          onClick={() => {
                            setSelectedPlatform(option.name);
                            setPlatformDropdownOpen(false);
                          }}
                        >
                          <span className="wealth-dropdown-value">
                            <PlatformAvatar name={option.name} type={option.type} size="sm" />
                            <span>{option.name}</span>
                          </span>
                          {active && <Check className="wealth-dropdown-check" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {!currentAccountModal && (
              <label>
                <span>Total capital</span>
                <MoneyInput
                  name="capital"
                  value={createCapitalInput}
                  onChange={setCreateCapitalInput}
                  placeholder="2.000.000"
                />
              </label>
            )}

            <label>
              <span>Note (optional)</span>
              <input
                maxLength={200}
                name="note"
                placeholder="e.g. US stocks, emergency fund"
                defaultValue={currentAccountModal?.note ?? ""}
              />
            </label>

            <div className="transaction-modal-actions">
              <button type="button" onClick={() => setAccountModal(undefined)}>
                Cancel
              </button>
              <TransactionSubmitButton>
                {currentAccountModal ? "Save changes" : "Save account"}
              </TransactionSubmitButton>
            </div>
          </form>
        )}
      </IosModal>

      {/* Top Up Capital Modal */}
      <IosModal
        open={Boolean(depositing)}
        data={depositing}
        onClose={() => setDepositing(null)}
        ariaLabelledBy="wealth-topup-title"
      >
        {(currentDepositing) =>
          currentDepositing ? (
            <form
              action={async (formData) => {
                setNotice(undefined);
                const result = await depositWealth(formData);
                if (result.error) {
                  setNotice({ message: result.error, error: true });
                  return;
                }
                setDepositing(null);
                setNotice({ message: `Added capital to ${currentDepositing.name}.` });
              }}
            >
              <header>
                <h2 id="wealth-topup-title">Top up capital</h2>
                <button type="button" aria-label="Close" onClick={() => setDepositing(null)}>
                  <X />
                </button>
              </header>

              <div className="wealth-modal-info wealth-modal-info-row">
                <PlatformAvatar name={currentDepositing.name} type={currentDepositing.type} size="sm" />
                <div>
                  <strong>{currentDepositing.name}</strong>
                  <span>Current active capital: {formatCurrency(currentDepositing.capital)}</span>
                </div>
              </div>

              <input type="hidden" name="id" value={currentDepositing.id} />

              <label>
                <span>Additional capital</span>
                <MoneyInput
                  name="amount"
                  value={topupAmountInput}
                  onChange={setTopupAmountInput}
                  placeholder="500.000"
                />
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
          ) : null
        }
      </IosModal>

      {/* Withdraw Modal with Live Profit / Loss Calculation */}
      <IosModal
        open={Boolean(withdrawing)}
        data={withdrawing}
        onClose={() => setWithdrawing(null)}
        ariaLabelledBy="wealth-withdraw-title"
      >
        {(currentWithdrawing) =>
          currentWithdrawing ? (
            <form
              action={async (formData) => {
                setNotice(undefined);
                const result = await withdrawWealth(formData);
                if (result.error) {
                  setNotice({ message: result.error, error: true });
                  return;
                }
                setWithdrawing(null);
                setNotice({ message: `Withdrawal recorded for ${currentWithdrawing.name}.` });
              }}
            >
              <header>
                <h2 id="wealth-withdraw-title">Withdraw funds</h2>
                <button type="button" aria-label="Close" onClick={() => setWithdrawing(null)}>
                  <X />
                </button>
              </header>

              <div className="wealth-modal-info wealth-modal-info-row">
                <PlatformAvatar name={currentWithdrawing.name} type={currentWithdrawing.type} size="sm" />
                <div>
                  <strong>{currentWithdrawing.name}</strong>
                  <span>Active capital: {formatCurrency(currentWithdrawing.capital)}</span>
                </div>
              </div>

              <input type="hidden" name="id" value={currentWithdrawing.id} />
              <input type="hidden" name="mode" value={withdrawMode} />

              <div className="wealth-seg-toggle" style={{ marginTop: 12 }} role="group" aria-label="Withdraw mode">
                <button
                  type="button"
                  className={withdrawMode === "full" ? "active" : ""}
                  onClick={() => {
                    setWithdrawMode("full");
                    setCapitalInput(String(currentWithdrawing.capital));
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
                  <span>Capital withdrawn</span>
                  <MoneyInput
                    name="capital_withdrawn"
                    value={capitalInput}
                    onChange={setCapitalInput}
                    placeholder="1.000.000"
                    max={currentWithdrawing.capital}
                  />
                </label>
              )}

              <label>
                <span>Amount received</span>
                <MoneyInput
                  name="received_amount"
                  value={receivedInput}
                  onChange={setReceivedInput}
                  placeholder="Enter actual withdrawn amount"
                  allowZero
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
          ) : null
        }
      </IosModal>

      {/* Delete Account Modal */}
      <IosModal
        open={Boolean(deleting)}
        data={deleting}
        onClose={() => setDeleting(null)}
        ariaLabelledBy="wealth-delete-title"
      >
        {(currentDeleting) =>
          currentDeleting ? (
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
                setNotice({ message: `Deleted ${currentDeleting.name}.` });
              }}
            >
              <header>
                <h2 id="wealth-delete-title">Delete account?</h2>
                <button type="button" aria-label="Close" onClick={() => setDeleting(null)}>
                  <X />
                </button>
              </header>
              <p>
                <strong>{currentDeleting.name}</strong>
                <span>Active capital: {formatCurrency(currentDeleting.capital)}</span>
                This will also remove its deposit and withdrawal history.
              </p>
              <input type="hidden" name="id" value={currentDeleting.id} />
              <div className="transaction-modal-actions">
                <button type="button" onClick={() => setDeleting(null)}>
                  Cancel
                </button>
                <TransactionSubmitButton>Delete account</TransactionSubmitButton>
              </div>
            </form>
          ) : null
        }
      </IosModal>
    </div>
  );
}
