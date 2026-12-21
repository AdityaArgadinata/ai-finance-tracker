"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Car,
  Cigarette,
  Coffee,
  Eye,
  EyeOff,
  Film,
  GraduationCap,
  Heart,
  HeartPulse,
  Plus,
  Receipt,
  Shirt,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
import { deleteBudget, saveBudget } from "@/app/actions/budgets";
import { TransactionSubmitButton } from "@/app/components/TransactionSubmitButton";
import {
  OVERALL_BUDGET_KEY,
  type BudgetProgress,
  type MonthlyBudgetSummary,
  type OverallBudgetMode,
} from "@/lib/budget";
import { formatCurrency, translateCategory } from "@/lib/utils";

interface BudgetModalState {
  kategori: string;
  overallMode: OverallBudgetMode;
  amount: string;
  threshold: string;
  isEdit: boolean;
  progress?: BudgetProgress;
}

const SHORT_MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

function formatPeriodRange(fromDate: string, toDate: string): { full: string; endShort: string } {
  const fromMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fromDate);
  const toMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(toDate);
  if (!fromMatch || !toMatch) return { full: `${fromDate} – ${toDate}`, endShort: toDate };
  const fromDay = Number(fromMatch[3]);
  const fromMonth = SHORT_MONTH[Number(fromMatch[2]) - 1];
  const toDay = Number(toMatch[3]);
  const toMonth = SHORT_MONTH[Number(toMatch[2]) - 1];
  const toYear = toMatch[1];
  return {
    full: `${fromDay} ${fromMonth} – ${toDay} ${toMonth} ${toYear}`,
    endShort: `${toDay} ${toMonth}`,
  };
}

function formatCompactRp(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1).replace(/\.0$/, "");
    return `${sign}Rp${val}M`;
  }
  if (abs >= 1_000) {
    const val = (abs / 1_000).toFixed(abs % 1_000 === 0 ? 0 : 1).replace(/\.0$/, "");
    return `${sign}Rp${val}k`;
  }
  return `${sign}Rp${abs}`;
}

function getCategoryIcon(category: string) {
  switch (category) {
    case "Cafe":
      return Coffee;
    case "Makanan & Minuman":
      return Utensils;
    case "Transportasi":
      return Car;
    case "Belanja":
      return ShoppingBag;
    case "Skincare":
      return Sparkles;
    case "Laundry":
      return Shirt;
    case "Tagihan & Utilitas":
      return Receipt;
    case "Hiburan":
      return Film;
    case "Kesehatan":
      return HeartPulse;
    case "Pendidikan":
      return GraduationCap;
    case "Date":
      return Heart;
    case "Rokok":
      return Cigarette;
    default:
      return Wallet;
  }
}

export function BudgetManager({
  summary,
  knownCategories,
}: {
  summary: MonthlyBudgetSummary;
  knownCategories: string[];
}) {
  const router = useRouter();
  const [modal, setModal] = useState<BudgetModalState | null>(null);
  const [deleting, setDeleting] = useState<BudgetProgress | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [hideAmounts, setHideAmounts] = useState(false);

  const budgetedSet = useMemo(() => {
    const keys = new Set(summary.categories.map((item) => item.kategori));
    if (summary.overallMode !== null) keys.add(OVERALL_BUDGET_KEY);
    return keys;
  }, [summary]);

  const unbudgetedCategories = useMemo(
    () => knownCategories.filter((cat) => !budgetedSet.has(cat)),
    [knownCategories, budgetedSet],
  );

  const openOverallEditModal = () => {
    setFormError(null);
    const mode: OverallBudgetMode = summary.overallMode ?? "custom";
    const initialAmount =
      mode === "custom" && summary.overall
        ? String(summary.overall.limit)
        : summary.categoryBudgetTotal > 0
          ? String(summary.categoryBudgetTotal)
          : "";
    setModal({
      kategori: OVERALL_BUDGET_KEY,
      overallMode: mode,
      amount: initialAmount,
      threshold: String(summary.overallThreshold),
      isEdit: summary.overallMode !== null,
    });
  };

  const openCreateModal = (presetCategory?: string) => {
    if (presetCategory === OVERALL_BUDGET_KEY) {
      openOverallEditModal();
      return;
    }
    setFormError(null);
    const defaultCategory = presetCategory ?? unbudgetedCategories[0] ?? OVERALL_BUDGET_KEY;
    setModal({
      kategori: defaultCategory,
      overallMode: "custom",
      amount: "",
      threshold: "80",
      isEdit: false,
    });
  };

  const openEditModal = (progress: BudgetProgress) => {
    if (progress.isOverall) {
      openOverallEditModal();
      return;
    }
    setFormError(null);
    setModal({
      kategori: progress.kategori,
      overallMode: "custom",
      amount: String(progress.limit),
      threshold: String(progress.threshold),
      isEdit: true,
      progress,
    });
  };

  const handleSave = async (formData: FormData) => {
    setFormError(null);
    const result = await saveBudget(formData);
    if (result.error) {
      setFormError(result.error);
      return;
    }
    setModal(null);
    router.refresh();
  };

  const handleDelete = async (formData: FormData) => {
    setDeleteError(null);
    const result = await deleteBudget(formData);
    if (result.error) {
      setDeleteError(result.error);
      return;
    }
    setDeleting(null);
    router.refresh();
  };

  const modalCategories = useMemo(() => {
    const list = [...knownCategories];
    if (modal?.kategori && modal.kategori !== OVERALL_BUDGET_KEY && !list.includes(modal.kategori)) {
      list.unshift(modal.kategori);
    }
    return list;
  }, [knownCategories, modal]);

  const overall = summary.overall;
  const period = formatPeriodRange(summary.fromDate, summary.toDate);
  const elapsedPercent = Math.min(
    100,
    Math.max(2, Math.round((summary.dayOfMonth / Math.max(1, summary.daysInMonth)) * 100)),
  );

  const projectedOverall = overall
    ? Math.round((overall.spent / Math.max(1, summary.dayOfMonth)) * summary.daysInMonth)
    : 0;
  const overallAheadOfPace = Boolean(overall && overall.spent > 0 && overall.percent > elapsedPercent);
  const overallBarTone = !overall
    ? "ok"
    : overall.status === "exceeded"
      ? "exceeded"
      : overall.status === "warning" || overallAheadOfPace
        ? "warning"
        : "ok";

  const mask = (text: string) => (hideAmounts ? "••••••" : text);

  return (
    <div className="budget-page">
      <section className="budget-header">
        <div>
          <h1>Budgets</h1>
          <p>
            {period.full} · {summary.remainingDays} {summary.remainingDays === 1 ? "day" : "days"} left
          </p>
        </div>

        <div className="budget-header-actions">
          <button type="button" className="budget-btn secondary" onClick={openOverallEditModal}>
            <SlidersHorizontal />
            <span>{summary.overallMode ? "Edit overall" : "Set overall"}</span>
          </button>
          <button
            type="button"
            className="budget-btn primary"
            onClick={() => openCreateModal()}
          >
            <Plus />
            <span>Add category</span>
          </button>
        </div>
      </section>

      <section className="budget-top-section">
        <div className="budget-hero-clean">
          {overall ? (
            <>
              <span className={`budget-hero-label${overall.remaining < 0 ? " over" : ""}`}>
                {overall.remaining >= 0 ? "Left to spend" : "Over budget"}
                {summary.overallMode === "auto" ? " · Auto sum" : ""}
              </span>

              <div className="budget-hero-value-row">
                <strong className={overall.remaining < 0 ? "over" : ""}>
                  {mask(formatCurrency(Math.abs(overall.remaining)))}
                </strong>
                <button
                  type="button"
                  className="budget-eye-btn"
                  aria-label={hideAmounts ? "Show amounts" : "Hide amounts"}
                  onClick={() => setHideAmounts((prev) => !prev)}
                >
                  {hideAmounts ? <EyeOff /> : <Eye />}
                </button>
              </div>

              <p className="budget-hero-daily">
                {overall.remaining >= 0
                  ? `${mask(formatCompactRp(summary.safeDailySpend ?? 0))} a day until ${period.endShort}`
                  : `Exceeded by ${mask(formatCompactRp(Math.abs(overall.remaining)))} · resets on 1st`}
              </p>

              <div className="budget-pace-track" aria-hidden="true">
                <div
                  className={`budget-pace-fill ${overallBarTone}`}
                  style={{ width: `${Math.min(overall.percent, 100)}%` }}
                />
                <span className="budget-pace-marker" style={{ left: `${elapsedPercent}%` }} />
              </div>

              <div className="budget-hero-caption">
                <span>
                  {mask(formatCompactRp(overall.spent))} spent of {mask(formatCompactRp(overall.limit))}
                  {overall.spent > 0 ? ` · on pace for ${mask(formatCompactRp(projectedOverall))} by the end` : ""}
                </span>
              </div>
            </>
          ) : (
            <>
              <span className="budget-hero-label">
                {summary.overallMode === "auto"
                  ? "Auto sum active · Add categories below"
                  : "Spent this month"}
              </span>

              <div className="budget-hero-value-row">
                <strong>{mask(formatCurrency(summary.totalSpent))}</strong>
                <button
                  type="button"
                  className="budget-eye-btn"
                  aria-label={hideAmounts ? "Show amounts" : "Hide amounts"}
                  onClick={() => setHideAmounts((prev) => !prev)}
                >
                  {hideAmounts ? <EyeOff /> : <Eye />}
                </button>
              </div>

              <p className="budget-hero-daily">
                Set an overall monthly cap (custom or auto-sum from categories) to track your daily pace.
              </p>
            </>
          )}
        </div>

        <aside className="budget-quick-panel">
          <h3>Quick add</h3>
          <p>
            {unbudgetedCategories.length > 0
              ? "Set a monthly limit for another category in one click."
              : "All standard categories already have a monthly budget."}
          </p>
          {unbudgetedCategories.length > 0 && (
            <div className="budget-quick-chips">
              {unbudgetedCategories.map((cat) => (
                <button type="button" key={cat} onClick={() => openCreateModal(cat)}>
                  <Plus /> {translateCategory(cat)}
                </button>
              ))}
            </div>
          )}
        </aside>
      </section>

      <section className="budget-categories-section">
        <div className="budget-categories-head">
          <h2>By category</h2>
          <p>The marker shows how far into the period you are</p>
        </div>

        <div className="budget-main-grid">
          {summary.categories.length > 0 ? (
            <div className="budget-list-panel">
              {summary.categories.map((item) => {
                const Icon = getCategoryIcon(item.kategori);
                const isOver = item.status === "exceeded";
                const isAhead = !isOver && item.spent > 0 && item.percent > elapsedPercent;
                const isNear = !isOver && item.status === "warning";
                const barTone = isOver ? "exceeded" : isAhead || isNear ? "warning" : "ok";
                const paceText = isOver
                  ? "Over budget"
                  : isAhead
                    ? "Ahead of pace"
                    : isNear
                      ? "Near limit"
                      : null;

                return (
                  <button
                    type="button"
                    className="budget-list-row"
                    key={item.kategori}
                    onClick={() => openEditModal(item)}
                  >
                    <div className="budget-row-icon" aria-hidden="true">
                      <Icon />
                    </div>

                    <div className="budget-row-main">
                      <div className="budget-row-top">
                        <strong>{translateCategory(item.kategori)}</strong>
                        <span className={`budget-row-left${isOver ? " over" : ""}`}>
                          {item.remaining >= 0
                            ? `${mask(formatCompactRp(item.remaining))} left`
                            : `${mask(formatCompactRp(Math.abs(item.remaining)))} over`}
                        </span>
                      </div>

                      <div className="budget-pace-track" aria-hidden="true">
                        <div
                          className={`budget-pace-fill ${barTone}`}
                          style={{ width: `${Math.min(item.percent, 100)}%` }}
                        />
                        <span className="budget-pace-marker" style={{ left: `${elapsedPercent}%` }} />
                      </div>

                      <div className="budget-row-bottom">
                        <span className={`budget-row-meta ${barTone}`}>
                          {mask(formatCurrency(item.spent))} / {mask(formatCurrency(item.limit))}
                          {paceText ? ` · ${paceText}` : ""}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="budget-empty-panel">
              <strong>No category budgets yet</strong>
              <p>Add monthly limits for categories like Food, Coffee, or Transport to track spending pace.</p>
            </div>
          )}
        </div>
      </section>

      {modal && (() => {
        const isCategoryDetail = modal.isEdit && modal.kategori !== OVERALL_BUDGET_KEY;
        const DetailIcon = getCategoryIcon(modal.kategori);
        return (
        <div
          className="transaction-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="budget-modal-title"
        >
          <form className={isCategoryDetail ? "budget-detail-modal" : undefined} action={handleSave}>
            <header>
              <h2 id="budget-modal-title">
                {modal.kategori === OVERALL_BUDGET_KEY
                  ? modal.isEdit
                    ? "Edit overall budget"
                    : "Set overall budget"
                  : modal.isEdit
                    ? "Edit category"
                    : "Add category budget"}
              </h2>
              <button type="button" aria-label="Close" onClick={() => setModal(null)}>
                <X />
              </button>
            </header>

            {isCategoryDetail && (
              <div className="budget-detail-hero">
                <div className="budget-detail-icon" aria-hidden="true">
                  <DetailIcon />
                </div>
                <div className="budget-detail-name">
                  <span>Category name</span>
                  <div>{translateCategory(modal.kategori)}</div>
                </div>
              </div>
            )}

            {modal.isEdit || modal.kategori === OVERALL_BUDGET_KEY ? (
              <input type="hidden" name="kategori" value={modal.kategori} />
            ) : (
              <label>
                <span>Category</span>
                <select
                  required
                  name="kategori"
                  value={modal.kategori}
                  onChange={(event) => setModal({ ...modal, kategori: event.target.value })}
                >
                  {modalCategories.map((cat) => (
                    <option value={cat} key={cat}>
                      {translateCategory(cat)}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {modal.kategori === OVERALL_BUDGET_KEY && (
              <>
                <input type="hidden" name="overall_mode" value={modal.overallMode} />
                <div className="budget-mode-field">
                  <span>Calculation mode</span>
                  <div className="budget-mode-toggle" role="group" aria-label="Overall budget mode">
                    <button
                      type="button"
                      className={modal.overallMode === "custom" ? "active" : ""}
                      onClick={() => setModal({ ...modal, overallMode: "custom" })}
                    >
                      Custom amount
                    </button>
                    <button
                      type="button"
                      className={modal.overallMode === "auto" ? "active" : ""}
                      onClick={() => setModal({ ...modal, overallMode: "auto" })}
                    >
                      Auto from categories
                    </button>
                  </div>
                </div>
              </>
            )}

            {modal.kategori === OVERALL_BUDGET_KEY && modal.overallMode === "auto" ? (
              <div className="budget-auto-preview">
                <span>Current total from {summary.categories.length} categories</span>
                <strong>{formatCurrency(summary.categoryBudgetTotal)}</strong>
                <small>
                  {summary.categories.length > 0
                    ? "Updates automatically whenever you add, edit, or remove a category budget."
                    : "Add at least one category budget so the overall limit calculates automatically."}
                </small>
              </div>
            ) : (
              <label>
                <span>Monthly budget (IDR)</span>
                <input
                  required
                  min="1"
                  step="1"
                  type="number"
                  name="amount"
                  placeholder="e.g. 1500000"
                  value={modal.amount}
                  onChange={(event) => setModal({ ...modal, amount: event.target.value })}
                />
              </label>
            )}

            <label>
              <span>Alert threshold (%)</span>
              <input
                required
                min="1"
                max="100"
                step="1"
                type="number"
                name="alert_threshold"
                value={modal.threshold}
                onChange={(event) => setModal({ ...modal, threshold: event.target.value })}
              />
            </label>

            {isCategoryDetail && (
              <Link
                className="budget-detail-tx-link"
                href={{
                  pathname: "/transactions",
                  query: {
                    category: modal.kategori,
                    from: summary.fromDate,
                    to: summary.toDate,
                  },
                }}
                onClick={() => setModal(null)}
              >
                <span>View transactions ({period.full})</span>
                <ArrowUpRight />
              </Link>
            )}

            {formError && <p className="budget-modal-error">{formError}</p>}

            {isCategoryDetail && modal.progress ? (
              <div className="budget-detail-actions">
                <button
                  type="button"
                  className="budget-detail-delete"
                  aria-label={`Delete ${translateCategory(modal.kategori)} budget`}
                  onClick={() => {
                    const target = modal.progress;
                    setModal(null);
                    setDeleteError(null);
                    if (target) setDeleting(target);
                  }}
                >
                  <Trash2 />
                </button>
                <TransactionSubmitButton>Save changes</TransactionSubmitButton>
              </div>
            ) : (
              <div className="transaction-modal-actions">
                <button type="button" onClick={() => setModal(null)}>
                  Cancel
                </button>
                <TransactionSubmitButton>Save budget</TransactionSubmitButton>
              </div>
            )}
          </form>
        </div>
        );
      })()}

      {deleting && (
        <div
          className="transaction-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-budget-title"
        >
          <form className="delete-transaction-modal" action={handleDelete}>
            <header>
              <h2 id="delete-budget-title">Remove budget?</h2>
              <button type="button" aria-label="Close" onClick={() => setDeleting(null)}>
                <X />
              </button>
            </header>
            <p>
              <strong>{deleting.isOverall ? "Overall Monthly Budget" : translateCategory(deleting.kategori)}</strong>
              <span>
                {deleting.limit > 0
                  ? `Monthly limit: ${formatCurrency(deleting.limit)}`
                  : "Auto-sum from category budgets"}
              </span>
              Your existing transactions will not be deleted.
            </p>
            <input type="hidden" name="kategori" value={deleting.kategori} />
            {deleteError && <p className="budget-modal-error">{deleteError}</p>}
            <div className="transaction-modal-actions">
              <button type="button" onClick={() => setDeleting(null)}>
                Cancel
              </button>
              <TransactionSubmitButton>Remove budget</TransactionSubmitButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
