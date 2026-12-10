"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Pencil,
  Plus,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { deleteBudget, saveBudget } from "@/app/actions/budgets";
import { TransactionSubmitButton } from "@/app/components/TransactionSubmitButton";
import {
  OVERALL_BUDGET_KEY,
  type BudgetProgress,
  type MonthlyBudgetSummary,
} from "@/lib/budget";
import { translateCategory } from "@/lib/utils";

const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

interface BudgetModalState {
  kategori: string;
  amount: string;
  threshold: string;
  isEdit: boolean;
}

const STATUS_LABELS: Record<BudgetProgress["status"], string> = {
  ok: "On track",
  warning: "Near limit",
  exceeded: "Over budget",
};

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

  const budgetedSet = useMemo(() => {
    const keys = new Set(summary.categories.map((item) => item.kategori));
    if (summary.overall) keys.add(OVERALL_BUDGET_KEY);
    return keys;
  }, [summary]);

  const unbudgetedCategories = useMemo(
    () => knownCategories.filter((cat) => !budgetedSet.has(cat)),
    [knownCategories, budgetedSet],
  );

  const openCreateModal = (presetCategory?: string) => {
    setFormError(null);
    const defaultCategory = presetCategory ?? unbudgetedCategories[0] ?? OVERALL_BUDGET_KEY;
    setModal({
      kategori: defaultCategory,
      amount: "",
      threshold: "80",
      isEdit: false,
    });
  };

  const openEditModal = (progress: BudgetProgress) => {
    setFormError(null);
    setModal({
      kategori: progress.kategori,
      amount: String(progress.limit),
      threshold: String(progress.threshold),
      isEdit: true,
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

  return (
    <>
      <section className="page-heading">
        <div>
          <span>Expanse</span>
          <h1>Budget</h1>
        </div>
        <button className="add-transaction" onClick={() => openCreateModal()}>
          <Plus /> Set budget
        </button>
      </section>

      <section className="budget-overview">
        <article className="budget-hero">
          <div className="budget-hero-head">
            <div>
              <span>Overall Monthly Budget</span>
              <h2>{summary.monthLabel}</h2>
            </div>
            <div className="budget-hero-actions">
              {overall ? (
                <>
                  <button
                    type="button"
                    aria-label="Edit overall monthly budget"
                    onClick={() => openEditModal(overall)}
                  >
                    <Pencil />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete overall monthly budget"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleting(overall);
                    }}
                  >
                    <Trash2 />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="budget-hero-cta"
                  onClick={() => openCreateModal(OVERALL_BUDGET_KEY)}
                >
                  <Plus /> Set overall limit
                </button>
              )}
            </div>
          </div>

          {overall ? (
            <>
              <div className="budget-hero-amounts">
                <strong>{currency.format(overall.spent)}</strong>
                <span>of {currency.format(overall.limit)} ({overall.percent}%)</span>
              </div>
              <div className="budget-progress-track hero-track" aria-hidden="true">
                <div
                  className={`budget-progress-fill ${overall.status}`}
                  style={{ width: `${Math.min(overall.percent, 100)}%` }}
                />
              </div>
              <div className="budget-hero-metrics">
                <div>
                  <span>{overall.remaining >= 0 ? "Remaining" : "Over budget"}</span>
                  <b>{currency.format(Math.abs(overall.remaining))}</b>
                </div>
                <div>
                  <span>Safe to spend / day</span>
                  <b>
                    {currency.format(summary.safeDailySpend ?? 0)}
                    <small> · {summary.remainingDays} days left</small>
                  </b>
                </div>
              </div>
            </>
          ) : (
            <div className="budget-hero-empty">
              <strong>{currency.format(summary.totalSpent)}</strong>
              <p>
                Spent so far this month. Set an overall monthly cap to track your safe daily spending limit.
              </p>
            </div>
          )}
        </article>

        <article className="card budget-summary-card">
          <div className="budget-summary-head">
            <div>
              <span>Monthly Status</span>
              <h2>Overview</h2>
            </div>
            <Target />
          </div>
          <dl className="budget-summary-stats">
            <div>
              <dt>Total spent this month</dt>
              <dd>{currency.format(summary.totalSpent)}</dd>
            </div>
            <div>
              <dt>Active category budgets</dt>
              <dd>{summary.categories.length}</dd>
            </div>
            <div>
              <dt>Alerts (warning / over)</dt>
              <dd className={summary.alerts.length ? "has-alerts" : ""}>
                {summary.alerts.length}
              </dd>
            </div>
          </dl>
          <p className="budget-reset-note">
            <CalendarClock /> Resets on 1st of every month · WIB ({summary.remainingDays} days remaining)
          </p>
        </article>
      </section>

      <section className="budget-section-head">
        <div>
          <span>By Category</span>
          <h2>Category limits</h2>
        </div>
        {unbudgetedCategories.length > 0 && summary.categories.length > 0 && (
          <div className="budget-quick-chips">
            {unbudgetedCategories.slice(0, 4).map((cat) => (
              <button key={cat} type="button" onClick={() => openCreateModal(cat)}>
                <Plus /> {translateCategory(cat)}
              </button>
            ))}
          </div>
        )}
      </section>

      {summary.categories.length > 0 ? (
        <section className="budget-grid">
          {summary.categories.map((item) => (
            <article className={`card budget-item-card ${item.status}`} key={item.kategori}>
              <div className="budget-item-head">
                <div>
                  <h3>{translateCategory(item.kategori)}</h3>
                  <small>Alert at {item.threshold}%</small>
                </div>
                <span className={`budget-status-pill ${item.status}`}>
                  {item.status === "ok" ? <CheckCircle2 /> : <AlertTriangle />}
                  {STATUS_LABELS[item.status]} · {item.percent}%
                </span>
              </div>

              <div className="budget-item-amounts">
                <strong>{currency.format(item.spent)}</strong>
                <span>/ {currency.format(item.limit)}</span>
              </div>

              <div className="budget-progress-track" aria-hidden="true">
                <div
                  className={`budget-progress-fill ${item.status}`}
                  style={{ width: `${Math.min(item.percent, 100)}%` }}
                />
              </div>

              <div className="budget-item-footer">
                <span className={item.remaining < 0 ? "over-text" : ""}>
                  {item.remaining >= 0
                    ? `${currency.format(item.remaining)} left`
                    : `Over by ${currency.format(Math.abs(item.remaining))}`}
                </span>
                <div className="budget-item-actions">
                  <Link
                    href={{
                      pathname: "/transactions",
                      query: {
                        category: item.kategori,
                        from: summary.fromDate,
                        to: summary.toDate,
                      },
                    }}
                    aria-label={`View ${item.kategori} transactions this month`}
                    title="View transactions"
                  >
                    <ArrowUpRight />
                  </Link>
                  <button
                    type="button"
                    aria-label={`Edit ${item.kategori} budget`}
                    onClick={() => openEditModal(item)}
                  >
                    <Pencil />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${item.kategori} budget`}
                    onClick={() => {
                      setDeleteError(null);
                      setDeleting(item);
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <article className="card budget-empty-card">
          <Target />
          <h3>No category budgets yet</h3>
          <p>
            Pick the categories you want to watch most closely—like Cafe, Makanan &amp; Minuman, or Transportasi—and Expanse will warn you here and in Telegram.
          </p>
          <div className="budget-empty-chips">
            {unbudgetedCategories.slice(0, 6).map((cat) => (
              <button key={cat} type="button" onClick={() => openCreateModal(cat)}>
                <Plus /> {translateCategory(cat)}
              </button>
            ))}
          </div>
        </article>
      )}

      {modal && (
        <div className="transaction-modal" role="dialog" aria-modal="true" aria-labelledby="budget-form-title">
          <form action={handleSave}>
            <header>
              <h2 id="budget-form-title">{modal.isEdit ? "Edit budget" : "Set budget"}</h2>
              <button type="button" aria-label="Close" onClick={() => setModal(null)}>
                <X />
              </button>
            </header>

            <label>
              <span>Target</span>
              {modal.isEdit ? (
                <>
                  <input type="hidden" name="kategori" value={modal.kategori} />
                  <input
                    readOnly
                    value={modal.kategori === OVERALL_BUDGET_KEY ? "Overall Monthly Budget" : translateCategory(modal.kategori)}
                  />
                </>
              ) : (
                <select
                  name="kategori"
                  value={modal.kategori}
                  onChange={(event) => setModal({ ...modal, kategori: event.target.value })}
                >
                  <option value={OVERALL_BUDGET_KEY}>Overall Monthly Budget</option>
                  {modalCategories.map((cat) => (
                    <option value={cat} key={cat}>
                      {translateCategory(cat)}
                    </option>
                  ))}
                </select>
              )}
            </label>

            <label>
              <span>Monthly limit (IDR)</span>
              <input
                required
                min="1"
                step="1"
                type="number"
                name="amount"
                placeholder="e.g. 500000"
                defaultValue={modal.amount}
              />
            </label>

            <label>
              <span>Alert threshold (%)</span>
              <input
                required
                min="1"
                max="100"
                step="1"
                type="number"
                name="alert_threshold"
                defaultValue={modal.threshold}
              />
            </label>

            {formError && <p className="budget-modal-error">{formError}</p>}

            <div className="transaction-modal-actions">
              <button type="button" onClick={() => setModal(null)}>
                Cancel
              </button>
              <TransactionSubmitButton>Save budget</TransactionSubmitButton>
            </div>
          </form>
        </div>
      )}

      {deleting && (
        <div className="transaction-modal" role="dialog" aria-modal="true" aria-labelledby="delete-budget-title">
          <form className="delete-transaction-modal" action={handleDelete}>
            <header>
              <h2 id="delete-budget-title">Remove budget?</h2>
              <button type="button" aria-label="Close" onClick={() => setDeleting(null)}>
                <X />
              </button>
            </header>
            <p>
              <strong>{deleting.label}</strong>
              <span>Monthly limit: {currency.format(deleting.limit)}</span>
              Your transactions will not be affected.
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
    </>
  );
}
